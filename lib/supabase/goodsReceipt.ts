import { supabase } from './client';
import { Warehouse, WarehouseWithDetails } from './warehouse';
import { Partner } from './partner';
import { ModelGoodsWithDetails } from './modelGoods';

export type GoodsReceiptStatus = 'Draft' | 'Created' | 'Receiving' | 'Received' | 'Completed' | 'Cancelled';
export type GoodsReceiptType = 'PO' | 'Transfer' | 'Return' | 'Manual';

// Base table interfaces
export interface GoodsReceiptHeader {
  id: string;
  receipt_no: string;
  receipt_type: GoodsReceiptType;
  status: GoodsReceiptStatus;
  ref_no?: string | null;
  partner_code?: string | null;
  source_wh_code?: string | null;
  wh_code: string;
  note?: string | null;
  created_by: string;
  created_at: string;
}

export interface GoodsReceiptLine {
  id: string;
  header_id: string;
  line_no: number;
  model_code: string;
  uom_code: string;
  qty_planned: number;
  qty_received: number;
  location_code?: string | null;
  created_at: string;
}

export interface GoodsReceiptTransactionalDetail {
    id: string;
    line_id: string;
    serial_number?: string | null;
    lot_no?: string | null;
    qty_received: number;
    location_code?: string | null;
    user_id?: string | null;
    device_id?: string | null;
    time_stamp: string;
}

export interface GoodsReceiptHistory {
  id: string;
  header_id: string;
  old_status: GoodsReceiptStatus | null;
  new_status: GoodsReceiptStatus;
  changed_by: string;
  changed_at: string;
}

// Interfaces with joined details
export interface GoodsReceiptHeaderDetails extends GoodsReceiptHeader {
  destination_warehouse: (WarehouseWithDetails & {wh_name: string}) | null;
  source_warehouse: (WarehouseWithDetails & {wh_name: string}) | null;
  mdm_partner: Partner | null;
}

export interface GoodsReceiptLineWithDetails extends GoodsReceiptLine {
  mdm_model_goods: ModelGoodsWithDetails | null;
  trx_goods_receipt_transactional_details: GoodsReceiptTransactionalDetail[];
}

export interface FullGoodsReceipt {
  header: GoodsReceiptHeaderDetails;
  lines: GoodsReceiptLineWithDetails[];
  history: GoodsReceiptHistory[];
}

// API functions
const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getGoodsReceipts = async (): Promise<GoodsReceiptHeaderDetails[]> => {
  const { data, error } = await supabase
    .from('trx_goods_receipt_header')
    .select(`
      *,
      destination_warehouse:mdm_warehouse!trx_goods_receipt_header_wh_code_fkey(wh_name),
      source_warehouse:mdm_warehouse!trx_goods_receipt_header_source_wh_code_fkey(wh_name),
      mdm_partner (partner_name)
    `)
    .order('created_at', { ascending: false });

  if (error) {
    handleSupabaseError(error, 'fetching goods receipts');
  }
  return (data || []) as unknown as GoodsReceiptHeaderDetails[];
};

export const getGoodsReceiptById = async (id: string): Promise<FullGoodsReceipt | null> => {
    const { data: header, error: headerError } = await supabase
        .from('trx_goods_receipt_header')
        .select(`
            *,
            destination_warehouse:mdm_warehouse!trx_goods_receipt_header_wh_code_fkey(*, mdm_branch(*, mdm_organization(*))),
            source_warehouse:mdm_warehouse!trx_goods_receipt_header_source_wh_code_fkey(*, mdm_branch(*, mdm_organization(*))),
            mdm_partner(*)
        `)
        .eq('id', id)
        .single();
    
    if (headerError) {
        if (headerError.code === 'PGRST116') return null; // Not found is not an error
        handleSupabaseError(headerError, 'fetching GR header');
    }
    if (!header) return null;

    const { data: lines, error: linesError } = await supabase
        .from('trx_goods_receipt_lines')
        .select(`
            *,
            mdm_model_goods(*),
            trx_goods_receipt_transactional_details(*)
        `)
        .eq('header_id', id)
        .order('line_no', { ascending: true });

    if (linesError) handleSupabaseError(linesError, 'fetching GR lines');
    
    const { data: history, error: historyError } = await supabase
        .from('trx_goods_receipt_history')
        .select('*')
        .eq('header_id', id)
        // FIX: Ensure history is sorted with the newest events first for consistency.
        .order('changed_at', { ascending: false });

    if (historyError) handleSupabaseError(historyError, 'fetching GR history');

    return {
        header: header as GoodsReceiptHeaderDetails,
        lines: (lines || []) as GoodsReceiptLineWithDetails[],
        history: (history || []) as GoodsReceiptHistory[],
    };
};

export interface GoodsReceiptUpsertPayload {
  header: Partial<Omit<GoodsReceiptHeader, 'id' | 'receipt_no' | 'created_at' | 'created_by'>>;
  lines: Partial<Omit<GoodsReceiptLine, 'id' | 'header_id' | 'created_at'>>[];
}

export const addOrUpdateGoodsReceipt = async (
    id: string | null,
    payload: GoodsReceiptUpsertPayload,
    user: string
): Promise<{ header: GoodsReceiptHeader, lines: GoodsReceiptLine[] }> => {
    
    if (id) { // Update existing draft
        const { data: existingHeader, error: fetchError } = await supabase
            .from('trx_goods_receipt_header')
            .select('status')
            .eq('id', id)
            .single();

        if(fetchError || !existingHeader) handleSupabaseError(fetchError, 'fetching existing GR for update');
        
        const oldStatus = existingHeader!.status;
        const newStatus = payload.header.status!;

        const { data: updatedHeader, error: headerUpdateError } = await supabase
            .from('trx_goods_receipt_header')
            .update({ ...payload.header, created_by: user })
            .eq('id', id)
            .select()
            .single();

        if (headerUpdateError) handleSupabaseError(headerUpdateError, 'updating GR header');

        if (oldStatus !== newStatus) {
            await supabase.from('trx_goods_receipt_history').insert({ header_id: id, old_status: oldStatus, new_status: newStatus, changed_by: user });
        }
        
        await supabase.from('trx_goods_receipt_lines').delete().eq('header_id', id);
        const linesToInsert = payload.lines.map(l => ({ ...l, header_id: id }));
        const { data: newLines, error: linesInsertError } = await supabase.from('trx_goods_receipt_lines').insert(linesToInsert).select();
        
        if (linesInsertError) handleSupabaseError(linesInsertError, 'updating GR lines');

        return { header: updatedHeader!, lines: newLines! };

    } else { // Create new
        const headerToInsert = { ...payload.header, created_by: user } as Omit<GoodsReceiptHeader, 'id' | 'receipt_no' | 'created_at'>;

        const { data: newHeader, error: headerInsertError } = await supabase
            .from('trx_goods_receipt_header')
            .insert(headerToInsert)
            .select()
            .single();
        
        if(headerInsertError) handleSupabaseError(headerInsertError, 'inserting new GR header');
        if(!newHeader) throw new Error("Failed to create GR header.");

        await supabase.from('trx_goods_receipt_history').insert({ header_id: newHeader.id, old_status: null, new_status: newHeader.status, changed_by: user });

        const linesToInsert = payload.lines.map(l => ({...l, header_id: newHeader.id }));
        const { data: newLines, error: linesInsertError } = await supabase.from('trx_goods_receipt_lines').insert(linesToInsert).select();

        if (linesInsertError) handleSupabaseError(linesInsertError, 'inserting new GR lines');
        
        return { header: newHeader, lines: newLines! };
    }
};

export const updateGoodsReceiptStatus = async (
    id: string,
    new_status: GoodsReceiptStatus,
    user: string
): Promise<void> => {
    const { data: current, error: fetchError } = await supabase
        .from('trx_goods_receipt_header')
        .select('status')
        .eq('id', id)
        .single();
    
    if(fetchError || !current) handleSupabaseError(fetchError, 'fetching GR for status update');

    const { error: updateError } = await supabase
        .from('trx_goods_receipt_header')
        .update({ status: new_status })
        .eq('id', id);

    if (updateError) handleSupabaseError(updateError, 'updating GR status');
    
    await supabase.from('trx_goods_receipt_history').insert({
        header_id: id,
        old_status: current!.status,
        new_status: new_status,
        changed_by: user,
    });
};

export const completeGoodsReceipt = async (
    id: string,
    user: string
): Promise<void> => {
    const { error } = await supabase.rpc('complete_goods_receipt', {
        p_gr_id: id,
        p_user_id: user
    });

    if (error) {
        handleSupabaseError(error, 'completing goods receipt via RPC');
    }
};