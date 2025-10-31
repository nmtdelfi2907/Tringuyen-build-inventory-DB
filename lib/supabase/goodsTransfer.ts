import { supabase } from './client';
import { WarehouseWithDetails } from './warehouse';
import { ModelGoodsWithDetails } from './modelGoods';
import { GoodsIssueHeader } from './goodsIssue';
import { GoodsReceiptHeader } from './goodsReceipt';

export type GoodsTransferStatus = 'Draft' | 'Created' | 'Exporting' | 'In Transit' | 'Receiving' | 'Awaiting Resolution' | 'Completed' | 'Cancelled';
export type GoodsTransferType = 'Internal' | 'Return' | 'Other';

// Base table interfaces
export interface GoodsTransferHeader {
  id: string;
  gt_no: string;
  transfer_type: GoodsTransferType;
  status: GoodsTransferStatus;
  source_wh_code: string;
  destination_wh_code: string;
  created_by: string;
  created_at: string;
}

export interface GoodsTransferLine {
  id: string;
  header_id: string;
  line_no: number;
  model_code: string;
  uom_code: string;
  qty_planned: number;
  qty_transferred: number;
  qty_received: number;
}

export interface GoodsTransferHistory {
  id: string;
  header_id: string;
  old_status: GoodsTransferStatus | null;
  new_status: GoodsTransferStatus;
  changed_by: string;
  changed_at: string;
}

// Interfaces with joined details
export interface GoodsTransferHeaderDetails extends GoodsTransferHeader {
  source_warehouse: (WarehouseWithDetails & {wh_name: string}) | null;
  destination_warehouse: (WarehouseWithDetails & {wh_name: string}) | null;
  associated_gis: Pick<GoodsIssueHeader, 'id' | 'gi_no'>[];
  associated_grs: Pick<GoodsReceiptHeader, 'id' | 'receipt_no'>[];
}

export interface GoodsTransferLineWithDetails extends GoodsTransferLine {
  mdm_model_goods: ModelGoodsWithDetails | null;
}

export interface FullGoodsTransfer {
  header: GoodsTransferHeaderDetails;
  lines: GoodsTransferLineWithDetails[];
  history: GoodsTransferHistory[];
  associated_gis: Pick<GoodsIssueHeader, 'id' | 'gi_no'>[];
  associated_grs: Pick<GoodsReceiptHeader, 'id' | 'receipt_no'>[];
}

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getGoodsTransfers = async (): Promise<GoodsTransferHeaderDetails[]> => {
  const { data: transfers, error: transferError } = await supabase
    .from('goods_transfer_header')
    .select(`
      *,
      source_warehouse:mdm_warehouse!goods_transfer_header_source_wh_code_fkey(wh_name),
      destination_warehouse:mdm_warehouse!goods_transfer_header_destination_wh_code_fkey(wh_name)
    `)
    .order('created_at', { ascending: false });

  if (transferError) handleSupabaseError(transferError, 'fetching goods transfers');
  if (!transfers) return [];
  
  const gtNos = transfers.map(t => t.gt_no);
  if(gtNos.length === 0) {
    return transfers.map(t => ({...t, associated_gis: [], associated_grs: []})) as GoodsTransferHeaderDetails[];
  }

  const { data: gis, error: giError } = await supabase.from('trx_goods_issue_header').select('id, gi_no, ref_no').in('ref_no', gtNos);
  if (giError) handleSupabaseError(giError, 'fetching associated GIs for GT list');

  const { data: grs, error: grError } = await supabase.from('trx_goods_receipt_header').select('id, receipt_no, ref_no').in('ref_no', gtNos);
  if (grError) handleSupabaseError(grError, 'fetching associated GRs for GT list');

  return transfers.map(transfer => ({
    ...transfer,
    associated_gis: gis?.filter(gi => gi.ref_no === transfer.gt_no) || [],
    associated_grs: grs?.filter(gr => gr.ref_no === transfer.gt_no) || [],
  })) as GoodsTransferHeaderDetails[];
};

export const getGoodsTransferById = async (id: string): Promise<FullGoodsTransfer | null> => {
    const { data: headerData, error: headerError } = await supabase
        .from('goods_transfer_header')
        .select(`
            *,
            source_warehouse:mdm_warehouse!goods_transfer_header_source_wh_code_fkey(*, mdm_branch(*, mdm_organization(*))),
            destination_warehouse:mdm_warehouse!goods_transfer_header_destination_wh_code_fkey(*, mdm_branch(*, mdm_organization(*)))
        `)
        .eq('id', id)
        .single();
    
    if (headerError) {
        if (headerError.code === 'PGRST116') return null; // Not found
        handleSupabaseError(headerError, 'fetching GT header');
    }
    if (!headerData) return null;

    const [
        { data: lines, error: linesError },
        { data: history, error: historyError },
        { data: associatedGIs, error: giError },
        { data: associatedGRs, error: grError },
    ] = await Promise.all([
        supabase.from('goods_transfer_line').select(`*, mdm_model_goods(*)`).eq('header_id', id).order('line_no', { ascending: true }),
        supabase.from('goods_transfer_history').select('*').eq('header_id', id).order('changed_at', { ascending: false }),
        supabase.from('trx_goods_issue_header').select('id, gi_no').eq('ref_no', headerData.gt_no),
        supabase.from('trx_goods_receipt_header').select('id, receipt_no').eq('ref_no', headerData.gt_no)
    ]);

    if (linesError) handleSupabaseError(linesError, 'fetching GT lines');
    if (historyError) handleSupabaseError(historyError, 'fetching GT history');
    if (giError) handleSupabaseError(giError, 'fetching associated GIs for GT detail');
    if (grError) handleSupabaseError(grError, 'fetching associated GRs for GT detail');

    return {
        header: {
            ...headerData,
            associated_gis: associatedGIs || [],
            associated_grs: associatedGRs || []
        } as GoodsTransferHeaderDetails,
        lines: (lines || []) as GoodsTransferLineWithDetails[],
        // FIX: Ensure history is sorted with the newest events first for consistency.
        history: (history || []) as GoodsTransferHistory[],
        associated_gis: (associatedGIs || []) as Pick<GoodsIssueHeader, 'id' | 'gi_no'>[],
        associated_grs: (associatedGRs || []) as Pick<GoodsReceiptHeader, 'id' | 'receipt_no'>[],
    };
};


export const addOrUpdateGoodsTransfer = async (
    transfer: FullGoodsTransfer,
    user: string
): Promise<{ header: GoodsTransferHeader; lines: GoodsTransferLine[] }> => {
    // This function seems to use an RPC that might not exist yet,
    // let's create a more direct implementation for now.
    const { header, lines } = transfer;
    const isNew = !header.id;

    if (isNew) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, gt_no, created_at, source_warehouse, destination_warehouse, associated_gis, associated_grs, ...headerToInsert } = header;
        const { data: newHeader, error: headerError } = await supabase.from('goods_transfer_header').insert({ ...headerToInsert, created_by: user }).select().single();
        if (headerError || !newHeader) handleSupabaseError(headerError, 'inserting new GT header');

        const linesToInsert = lines.map(l => ({
            header_id: newHeader.id,
            line_no: l.line_no,
            model_code: l.model_code,
            uom_code: l.uom_code,
            qty_planned: l.qty_planned,
        }));

        const { data: newLines, error: linesError } = await supabase.from('goods_transfer_line').insert(linesToInsert).select();
        if (linesError) handleSupabaseError(linesError, 'inserting new GT lines');
        
        await supabase.from('goods_transfer_history').insert({ header_id: newHeader.id, new_status: newHeader.status, changed_by: user });

        return { header: newHeader, lines: newLines || [] };
    } else {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, gt_no, created_at, source_warehouse, destination_warehouse, associated_gis, associated_grs, ...headerToUpdate } = header;
        const { data: updatedHeader, error: headerError } = await supabase.from('goods_transfer_header').update(headerToUpdate).eq('id', id).select().single();
        if (headerError) handleSupabaseError(headerError, 'updating GT header');
        
        await supabase.from('goods_transfer_line').delete().eq('header_id', id);
        const linesToInsert = lines.map(l => ({
            header_id: id,
            line_no: l.line_no,
            model_code: l.model_code,
            uom_code: l.uom_code,
            qty_planned: l.qty_planned,
        }));
        const { data: newLines, error: linesError } = await supabase.from('goods_transfer_line').insert(linesToInsert).select();
        if (linesError) handleSupabaseError(linesError, 'upserting GT lines');
        
        return { header: updatedHeader!, lines: newLines || [] };
    }
};


export const updateGoodsTransferStatus = async (
    id: string,
    new_status: GoodsTransferStatus,
    user: string
): Promise<void> => {
     const { error } = await supabase.rpc('process_gt_state_change', {
        p_gt_id: id,
        p_new_status: new_status,
        p_user_id: user
    });
    
    if (error) {
        handleSupabaseError(error, 'processing GT state change');
    }
};