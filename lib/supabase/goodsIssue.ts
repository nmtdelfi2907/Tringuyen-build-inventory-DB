import { supabase } from './client';
import { WarehouseWithDetails } from './warehouse';
import { Partner } from './partner';
import { ModelGoodsWithDetails } from './modelGoods';

export type GoodsIssueStatus = 'Draft' | 'Created' | 'Picking' | 'Picked' | 'AdjustmentRequested' | 'Completed' | 'Cancelled';
export type GoodsIssueType = 'SO' | 'Transfer' | 'ReturnToSupplier' | 'Manual';
export type GoodsIssueMode = 'Summary' | 'Detail';

// Base table interfaces
export interface GoodsIssueHeader {
  id: string;
  gi_no: string;
  issue_type: GoodsIssueType;
  issue_mode: GoodsIssueMode;
  status: GoodsIssueStatus;
  ref_no?: string | null;
  partner_code?: string | null;
  source_wh_code: string;
  destination_wh_code?: string | null;
  note?: string | null;
  created_by: string;
  created_at: string;
}

export interface GoodsIssueLine {
  id: string;
  header_id: string;
  line_no: number;
  model_code: string;
  uom_code: string;
  qty_planned: number;
  qty_picked: number;
  created_at: string;
}

export interface GoodsIssueDetail {
    id: string;
    line_id: string;
    serial_number?: string | null;
    lot_code?: string | null;
    qty_planned: number;
    created_at: string;
}

export interface GoodsIssueHistory {
  id: string;
  header_id: string;
  old_status: GoodsIssueStatus | null;
  new_status: GoodsIssueStatus;
  changed_by: string;
  changed_at: string;
}

// Interfaces with joined details
export interface GoodsIssueHeaderDetails extends GoodsIssueHeader {
  source_warehouse: (WarehouseWithDetails & {wh_name: string}) | null;
  destination_warehouse: (WarehouseWithDetails & {wh_name: string}) | null;
  mdm_partner: Partner | null;
}

export interface GoodsIssueLineWithDetails extends GoodsIssueLine {
  mdm_model_goods: ModelGoodsWithDetails | null;
  details: GoodsIssueDetail[];
}

export interface FullGoodsIssue {
  header: GoodsIssueHeaderDetails;
  lines: GoodsIssueLineWithDetails[];
  history: GoodsIssueHistory[];
}

export interface AvailableStock {
    value: string; // serial_number or lot_code
    label: string; // for display
    qty: number;
}

// New type for system-reserved items
export interface SystemReservedDetail {
    tracking_code: string;
    reserved_qty: number;
}


// API functions
export const getGoodsIssues = async (): Promise<GoodsIssueHeaderDetails[]> => {
  const { data, error } = await supabase
    .from('trx_goods_issue_header')
    .select(`
      *,
      source_warehouse:mdm_warehouse!trx_goods_issue_header_source_wh_code_fkey(wh_name),
      destination_warehouse:mdm_warehouse!trx_goods_issue_header_destination_wh_code_fkey(wh_name),
      mdm_partner (partner_name)
    `)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching goods issues:', error);
    throw new Error(error.message);
  }
  return (data || []) as unknown as GoodsIssueHeaderDetails[];
};

export const getGoodsIssueById = async (id: string): Promise<FullGoodsIssue | null> => {
    const { data: header, error: headerError } = await supabase
        .from('trx_goods_issue_header')
        .select(`
            *,
            source_warehouse:mdm_warehouse!trx_goods_issue_header_source_wh_code_fkey(*, mdm_branch(*, mdm_organization(*))),
            destination_warehouse:mdm_warehouse!trx_goods_issue_header_destination_wh_code_fkey(*, mdm_branch(*, mdm_organization(*))),
            mdm_partner(*)
        `)
        .eq('id', id)
        .single();
    
    if (headerError) {
        console.error('Error fetching GI header:', headerError);
        throw new Error(headerError.message);
    }
    if (!header) return null;

    const { data: lines, error: linesError } = await supabase
        .from('trx_goods_issue_lines')
        .select(`*, mdm_model_goods(*), details:trx_goods_issue_details(*)`)
        .eq('header_id', id)
        .order('line_no', { ascending: true });

    if (linesError) {
        console.error('Error fetching GI lines:', linesError);
        throw new Error(linesError.message);
    }
    
    const { data: history, error: historyError } = await supabase
        .from('trx_goods_issue_history')
        .select('*')
        .eq('header_id', id)
        .order('changed_at', { ascending: false });

    if (historyError) {
        console.error('Error fetching GI history:', historyError);
        throw new Error(historyError.message);
    }

    return {
        header: header as GoodsIssueHeaderDetails,
        lines: (lines || []) as GoodsIssueLineWithDetails[],
        history: (history || []) as GoodsIssueHistory[],
    };
};

export const addOrUpdateGoodsIssue = async (
    issue: FullGoodsIssue,
    user: string
): Promise<{ header: GoodsIssueHeader, lines: GoodsIssueLine[] }> => {
    const isNew = !issue.header.id;

    // Helper to clean header object from relational properties before insert/update
    const cleanHeader = (header: GoodsIssueHeaderDetails) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, gi_no, created_at, source_warehouse, destination_warehouse, mdm_partner, ...rest } = header;
        return rest;
    };

    if (isNew) {
        const headerToInsert = cleanHeader(issue.header);
        (headerToInsert as Partial<GoodsIssueHeader>).created_by = user;
        
        const { data: newHeader, error: headerErr } = await supabase.from('trx_goods_issue_header').insert(headerToInsert).select().single();
        if (headerErr || !newHeader) throw headerErr || new Error("Failed to create GI Header");
        
        await supabase.from('trx_goods_issue_history').insert({ header_id: newHeader.id, new_status: newHeader.status, changed_by: user });
        
        for (const line of issue.lines) {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { id, created_at, header_id, details, mdm_model_goods, ...lineToInsert } = line;
            const { data: newLine, error: lineErr } = await supabase.from('trx_goods_issue_lines').insert({...lineToInsert, header_id: newHeader.id}).select().single();
            if (lineErr || !newLine) throw lineErr || new Error("Failed to create GI line");

            if (details && details.length > 0) {
                const detailsToInsert = details.map(d => {
                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                    const { id, created_at, line_id, ...detailToInsert } = d;
                    return { ...detailToInsert, line_id: newLine.id };
                });
                const { error: detailErr } = await supabase.from('trx_goods_issue_details').insert(detailsToInsert);
                if (detailErr) throw detailErr;
            }
        }
        const { data: savedLines } = await supabase.from('trx_goods_issue_lines').select().eq('header_id', newHeader.id);
        return { header: newHeader, lines: savedLines || [] };
    } else { // Update
        const headerToUpdate = cleanHeader(issue.header);
        
        const { data: updatedHeader, error: headerErr } = await supabase.from('trx_goods_issue_header').update(headerToUpdate).eq('id', issue.header.id).select().single();
        if(headerErr || !updatedHeader) throw headerErr || new Error("Failed to update GI header");

        // Simple approach: delete all children and re-insert. Safe for draft.
        const { data: oldLines } = await supabase.from('trx_goods_issue_lines').select('id').eq('header_id', updatedHeader.id);
        if (oldLines && oldLines.length > 0) {
             await supabase.from('trx_goods_issue_details').delete().in('line_id', oldLines.map(l => l.id));
        }
        await supabase.from('trx_goods_issue_lines').delete().eq('header_id', updatedHeader.id);

        for (const line of issue.lines) {
             // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { id, created_at, header_id, details, mdm_model_goods, ...lineToInsert } = line;
            const { data: newLine, error: lineErr } = await supabase.from('trx_goods_issue_lines').insert({...lineToInsert, header_id: updatedHeader.id}).select().single();
            if (lineErr || !newLine) throw lineErr || new Error("Failed to create GI line on update");
            if (details && details.length > 0) {
                const detailsToInsert = details.map(d => {
                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                    const { id, created_at, line_id, ...detailToInsert } = d;
                    return { ...detailToInsert, line_id: newLine.id };
                });
                const { error: detailErr } = await supabase.from('trx_goods_issue_details').insert(detailsToInsert);
                if (detailErr) throw detailErr;
            }
        }
        const { data: savedLines } = await supabase.from('trx_goods_issue_lines').select().eq('header_id', updatedHeader.id);
        return { header: updatedHeader, lines: savedLines || [] };
    }
};

/**
 * Unified function to handle all status changes for a Goods Issue.
 * This calls the single RPC function `process_gi_state_change` which contains
 * all business logic for reservation, completion, and cancellation.
 * @param id The ID of the Goods Issue header.
 * @param new_status The target status.
 * @param user The user performing the action.
 */
export const updateGoodsIssueStatus = async (id: string, new_status: GoodsIssueStatus, user: string): Promise<void> => {
    const { error } = await supabase.rpc('process_gi_state_change', {
        p_gi_id: id,
        p_new_status: new_status,
        p_user_id: user
    });
    
    if (error) {
        console.error('Error processing GI state change:', error);
        throw new Error(error.message);
    }
};


export const getAvailableStockForGI = async (warehouseCode: string, modelCode: string, searchTerm: string): Promise<AvailableStock[]> => {
    const { data, error } = await supabase.rpc('get_available_stock_for_gi', {
        p_wh_code: warehouseCode,
        p_model_code: modelCode,
        p_search_term: searchTerm
    });

    if (error) {
        console.error('Error fetching available stock for GI:', error);
        throw new Error(error.message);
    }

    return (data || []).map((item: any) => ({
        value: item.identifier, // The function returns 'identifier'
        label: item.identifier,
        qty: item.quantity
    }));
};

/**
 * NEW FUNCTION: Fetches the specific serials/lots reserved by the system for a given GI line.
 * @param lineId The UUID of the trx_goods_issue_lines record.
 * @returns A promise that resolves to an array of system-reserved details.
 */
export const getSystemReservedDetailsForLine = async (lineId: string): Promise<SystemReservedDetail[]> => {
    if (!lineId) return [];

    const { data, error } = await supabase.rpc('get_reserved_details_for_gi_line', {
        p_line_id: lineId
    });

    if (error) {
        console.error('Error fetching system reserved details:', error);
        throw new Error(error.message);
    }
    return data || [];
};
