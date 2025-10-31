import { supabase } from './client';
import { ModelGoodsWithDetails } from './modelGoods';
import { WarehouseWithDetails } from './warehouse';

export type InventoryCountStatus = 'Draft' | 'Created' | 'Counting' | 'Counted' | 'Completed' | 'Cancelled';
export type InventoryCountType = 'Full' | 'Cycle';
export type InventoryCountScopeType = 'Warehouse' | 'Location' | 'Model';

export interface InventoryCountHistory {
  id: string;
  header_id: string;
  old_status: InventoryCountStatus | null;
  new_status: InventoryCountStatus;
  changed_by: string;
  changed_at: string;
}

export interface InventoryCountTransactionalDetail {
  id: string;
  line_id: string;
  serial_number?: string | null;
  lot_no?: string | null;
  counted_qty: number;
  user_id?: string | null;
  created_at: string;
  loc_code?: string | null;
}

export interface InventoryCountSnapshotDetail {
  id: string;
  line_id: string;
  serial_number?: string | null;
  lot_no?: string | null;
  system_qty: number;
}

export interface InventoryCountHeader {
  id: string | null; // Allow null for new records
  count_no: string;
  wh_code: string;
  status: InventoryCountStatus;
  count_type: InventoryCountType;
  scope_type: InventoryCountScopeType;
  scope_location_ids: string[] | null;
  scope_model_ids: string[] | null;
  snapshot_time: string | null;
  note?: string | null;
  created_by: string;
  created_at: string;
}

export interface InventoryCountLine {
  id: string;
  header_id: string;
  line_no: number;
  model_code: string;
  loc_code: string;
  tracking_type?: 'Serial' | 'Lot' | 'None' | null;
  system_qty: number;
  counted_qty: number | null;
  diff_qty: number;
  uom_code?: string;
}

// FIX: Update mdm_warehouse to use the full WarehouseWithDetails type, making nested properties like mdm_branch available for detail views.
export interface InventoryCountHeaderWithDetails extends InventoryCountHeader {
    mdm_warehouse: WarehouseWithDetails | null;
}

export interface InventoryCountLineWithDetails extends InventoryCountLine {
    mdm_model_goods: ModelGoodsWithDetails | null;
    ic_transactional_details: InventoryCountTransactionalDetail[];
    ic_snapshot_details: InventoryCountSnapshotDetail[];
}

export interface FullInventoryCount {
  header: InventoryCountHeaderWithDetails;
  lines: InventoryCountLineWithDetails[];
  history: InventoryCountHistory[];
}

// New type for the RPC result
export interface InventoryCountLineDetail {
  tracking_code: string;
  system_qty: number;
  counted_qty: number;
  difference: number;
  counter: string | null;
  count_time: string | null;
}

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getInventoryCounts = async (): Promise<InventoryCountHeaderWithDetails[]> => {
    const { data, error } = await supabase
        .from('ic_header')
        .select(`*, mdm_warehouse (wh_name)`)
        .order('created_at', { ascending: false });

    if (error) handleSupabaseError(error, 'fetching inventory counts');
    // FIX: Add a type assertion to accommodate the updated InventoryCountHeaderWithDetails type, aligning with the project's pattern for list views.
    return (data || []) as unknown as InventoryCountHeaderWithDetails[];
};

export const getInventoryCountById = async (id: string): Promise<FullInventoryCount | null> => {
    const { data: header, error: headerError } = await supabase
        .from('ic_header')
        .select(`*, mdm_warehouse!inner(*, mdm_branch(*, mdm_organization(*)))`)
        .eq('id', id)
        .single();
    
    if (headerError) {
        if (headerError.code === 'PGRST116') return null;
        handleSupabaseError(headerError, 'fetching inventory count header');
    }
    if (!header) return null;

    const { data: lines, error: linesError } = await supabase
        .from('ic_line')
        .select(`
            *, 
            mdm_model_goods(*), 
            ic_transactional_details(*),
            ic_snapshot_details(*)
        `)
        .eq('header_id', id)
        .order('line_no', { ascending: true });
    
    if (linesError) handleSupabaseError(linesError, 'fetching inventory count lines');

    const { data: history, error: historyError } = await supabase
        .from('ic_history')
        .select('*')
        .eq('header_id', id)
        // FIX: Ensure history is sorted with the newest events first for consistency.
        .order('changed_at', { ascending: false });

    if (historyError) handleSupabaseError(historyError, 'fetching inventory count history');

    return {
        header: header as InventoryCountHeaderWithDetails,
        lines: (lines || []) as InventoryCountLineWithDetails[],
        history: (history || []) as InventoryCountHistory[],
    };
};

// New function to call the RPC
export const getInventoryCountLineDetails = async (lineId: string): Promise<InventoryCountLineDetail[]> => {
  if (!lineId) return [];
  // This RPC performs a FULL OUTER JOIN between snapshot and transactional details
  // for a given line, to compare system vs counted quantities at a granular level.
  const { data, error } = await supabase.rpc('get_inventory_count_line_details', {
    p_line_id: lineId,
  });

  if (error) {
    handleSupabaseError(error, 'fetching inventory count line details via RPC');
  }

  return data || [];
};

export const previewInventoryOnhand = async (
    warehouseCode: string,
    locationCodes: string[] | null,
    modelCodes: string[] | null
): Promise<Partial<InventoryCountLine>[]> => {
    const { data, error } = await supabase.rpc('preview_inventory_onhand', {
        p_wh_code: warehouseCode,
        p_scope_locations: locationCodes,
        p_scope_models: modelCodes,
    });

    if (error) handleSupabaseError(error, 'previewing onhand for inventory count');
    return data || [];
};

export const upsertInventoryCountDraft = async (
    headerData: Partial<InventoryCountHeader>,
    linesData: Partial<InventoryCountLine>[],
    user: string
): Promise<string> => {
    // Sanitize the header data before sending it to the RPC.
    // Specifically, if the ID is an empty string (from the 'new' form state),
    // it must be converted to null to avoid a UUID casting error in PostgreSQL.
    const sanitizedHeader = { ...headerData };
    if (sanitizedHeader.id === '') {
        sanitizedHeader.id = null;
    }
    
    const { data, error } = await supabase.rpc('upsert_inventory_count_draft', {
        p_header_data: sanitizedHeader,
        p_lines_data: linesData,
        p_user_id: user,
    });

    if (error) handleSupabaseError(error, 'saving inventory count draft');
    if (!data) throw new Error('Failed to save draft.');
    return data;
};

export const snapshotInventoryCount = async (id: string, user: string): Promise<void> => {
    const { error } = await supabase.rpc('snapshot_inventory_count', {
        p_header_id: id,
        p_user_id: user,
    });
    if (error) handleSupabaseError(error, 'creating inventory count snapshot');
};

export const completeInventoryCount = async (id: string, user: string): Promise<void> => {
    const { error } = await supabase.rpc('complete_inventory_count', {
        p_header_id: id,
        p_user_id: user
    });
    if (error) handleSupabaseError(error, 'completing inventory count');
};

export const cancelInventoryCount = async (id: string, user: string): Promise<void> => {
    const { error } = await supabase.rpc('cancel_inventory_count', {
        p_header_id: id,
        p_user_id: user
    });
    if (error) handleSupabaseError(error, 'cancelling inventory count');
};
