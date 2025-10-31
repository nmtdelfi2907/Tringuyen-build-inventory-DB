import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
    FullGoodsReceipt, 
    getGoodsReceiptById, 
    GoodsReceiptHeader,
    GoodsReceiptLine,
    addOrUpdateGoodsReceipt, 
    updateGoodsReceiptStatus,
    completeGoodsReceipt,
    GoodsReceiptStatus
} from '../../lib/supabase/goodsReceipt';
import { useToast } from '../../contexts/ToastContext';
import { Skeleton } from '../../components/ui/skeleton';
import GoodsReceiptDetailView from './goods-receipt/GoodsReceiptDetailView';
import GoodsReceiptEditView from './goods-receipt/GoodsReceiptEditView';

const GoodsReceiptDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [receipt, setReceipt] = useState<FullGoodsReceipt | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isNew = id === 'new';

  const fetchData = useCallback(async () => {
    if (isNew) {
      setReceipt({
        header: {
          id: '',
          receipt_no: 'NEW',
          receipt_type: 'Manual',
          status: 'Draft',
          wh_code: '', 
          created_at: new Date().toISOString(),
          created_by: 'admin',
          destination_warehouse: null,
          source_warehouse: null,
          mdm_partner: null
        },
        lines: [],
        history: []
      });
      setIsLoading(false);
      return;
    }

    if (!id) {
        navigate('/dashboard/warehouse/goods-receipt');
        return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const data = await getGoodsReceiptById(id);

      if (!data) {
        throw new Error('Goods Receipt not found.');
      }
      setReceipt(data);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch goods receipt details.';
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [id, isNew, navigate, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async (
    headerData: GoodsReceiptHeader,
    linesData: GoodsReceiptLine[],
    newStatus: 'Draft' | 'Created'
  ) => {
    const headerPayload = {
        receipt_type: headerData.receipt_type,
        ref_no: headerData.ref_no || null,
        partner_code: headerData.partner_code || null,
        source_wh_code: headerData.source_wh_code || null,
        wh_code: headerData.wh_code,
        status: newStatus,
        note: headerData.note || null,
    };
    
    const linesPayload = linesData.map(l => ({
        line_no: l.line_no,
        model_code: l.model_code,
        uom_code: l.uom_code,
        qty_planned: l.qty_planned,
        qty_received: 0,
        location_code: null,
    }));
    
    try {
        const user = 'admin'; // Hardcoded for now
        // FIX: Removed obsolete comment as the function call is correct.
        const { header: savedHeader } = await addOrUpdateGoodsReceipt(
            isNew ? null : id!,
            { header: headerPayload, lines: linesPayload },
            user
        );
        showToast(`Goods Receipt ${newStatus.toLowerCase()} successfully!`, 'success');
        
        // Use replace to prevent back button from going to the 'new' or previous draft state
        navigate(`/dashboard/warehouse/goods-receipt/${savedHeader.id}`, { replace: true });
        
        // Manually trigger a refetch if we are already on the same page (editing a draft)
        if (!isNew && id === savedHeader.id) {
            fetchData();
        }

    } catch(err) {
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        showToast(`Error saving: ${errorMessage}`, 'error');
    }
  };

  const handleStatusChange = async (newStatus: GoodsReceiptStatus) => {
    if (!id || isNew) return;
    try {
        if (newStatus === 'Completed') {
            await completeGoodsReceipt(id, 'admin');
            showToast('Goods Receipt completed and inventory updated!', 'success');
        } else {
            await updateGoodsReceiptStatus(id, newStatus, 'admin'); // Pass user
            showToast(`Status updated to ${newStatus}`, 'success');
        }
        fetchData(); // Refetch to show updated status and actions
    } catch(err) {
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        showToast(`Error updating status: ${errorMessage}`, 'error');
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 md:p-8">
        <Skeleton className="h-8 w-1/3" />
         <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
                <Skeleton className="h-48 w-full rounded-2xl" />
                <Skeleton className="h-64 w-full rounded-2xl" />
            </div>
            <div className="lg:col-span-1 space-y-6">
                <Skeleton className="h-32 w-full rounded-2xl" />
                <Skeleton className="h-40 w-full rounded-2xl" />
            </div>
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="text-center text-red-500 p-8">{error}</div>;
  }
  
  if (!receipt) {
    return null;
  }

  const isEditable = receipt.header.status === 'Draft' || isNew;

  return (
    <>
      {isEditable ? (
        <GoodsReceiptEditView 
          receipt={receipt} 
          onSave={handleSave}
        />
      ) : (
        <GoodsReceiptDetailView receipt={receipt} onStatusChange={handleStatusChange} />
      )}
    </>
  );
};

export default GoodsReceiptDetailPage;