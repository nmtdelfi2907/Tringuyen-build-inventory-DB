import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
    FullGoodsTransfer, 
    getGoodsTransferById, 
    addOrUpdateGoodsTransfer,
    updateGoodsTransferStatus,
    GoodsTransferStatus
} from '../../lib/supabase/goodsTransfer';
import { useToast } from '../../contexts/ToastContext';
import { Skeleton } from '../../components/ui/skeleton';
import GoodsTransferDetailView from './goods-transfer/GoodsTransferDetailView';
import GoodsTransferEditView from './goods-transfer/GoodsTransferEditView';

const GoodsTransferDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [transfer, setTransfer] = useState<FullGoodsTransfer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isNew = id === 'new';
  const user = 'admin'; // Hardcoded for now

  const fetchData = useCallback(async () => {
    if (isNew) {
      setTransfer({
        header: {
          id: '', gt_no: 'NEW', transfer_type: 'Internal', status: 'Draft', 
          source_wh_code: '', destination_wh_code: '', created_by: user,
          created_at: new Date().toISOString(), source_warehouse: null,
          destination_warehouse: null, associated_gis: [], associated_grs: []
        },
        lines: [], history: [], associated_gis: [], associated_grs: []
      });
      setIsLoading(false);
      return;
    }

    if (!id) { navigate('/dashboard/warehouse/goods-transfer'); return; }

    try {
      setIsLoading(true);
      setError(null);
      const data = await getGoodsTransferById(id);
      if (!data) throw new Error('Goods Transfer not found.');
      setTransfer(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch goods transfer details.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [id, isNew, navigate, showToast]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSave = async (
    transferData: FullGoodsTransfer,
    targetStatus: 'Draft' | 'Created'
  ) => {
    const payload = {
        ...transferData,
        header: { ...transferData.header, status: 'Draft' as const }
    };

    try {
        const { header: savedHeader } = await addOrUpdateGoodsTransfer(payload, user);
        
        if (targetStatus === 'Draft') {
            showToast(`Goods Transfer draft saved successfully!`, 'success');
            if (isNew) {
                navigate(`/dashboard/warehouse/goods-transfer/${savedHeader.id}`, { replace: true });
            } else {
                fetchData();
            }
        } else if (targetStatus === 'Created') {
            showToast(`Draft saved, now creating transfer...`, 'info');
            await handleStatusChange('Created', savedHeader.id);
        }
    } catch(err) {
        const msg = err instanceof Error ? err.message : 'An unknown error occurred.';
        showToast(`Error saving: ${msg}`, 'error');
        throw err; // re-throw to keep saving indicator active
    }
  };

  const handleStatusChange = async (newStatus: GoodsTransferStatus, transferId: string = id!) => {
    if (!transferId || transferId === 'new') return;
    try {
        await updateGoodsTransferStatus(transferId, newStatus, user);
        showToast(`Status updated to ${newStatus}`, 'success');
        
        if (isNew && newStatus === 'Created') {
             navigate(`/dashboard/warehouse/goods-transfer/${transferId}`, { replace: true });
        } else {
            fetchData();
        }
    } catch(err) {
        const msg = err instanceof Error ? err.message : 'An unknown error occurred.';
        showToast(`Error updating status: ${msg}`, 'error');
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 md:p-8">
        <Skeleton className="h-8 w-1/3" />
         <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6"><Skeleton className="h-48 w-full rounded-2xl" /><Skeleton className="h-64 w-full rounded-2xl" /></div>
            <div className="lg:col-span-1 space-y-6"><Skeleton className="h-32 w-full rounded-2xl" /><Skeleton className="h-40 w-full rounded-2xl" /></div>
        </div>
      </div>
    );
  }

  if (error) return <div className="text-center text-red-500 p-8">{error}</div>;
  if (!transfer) return null;

  const isEditable = transfer.header.status === 'Draft' || isNew;

  return (
    <>
      {isEditable ? (
        <GoodsTransferEditView transfer={transfer} onSave={handleSave} />
      ) : (
        <GoodsTransferDetailView transfer={transfer} onStatusChange={handleStatusChange} />
      )}
    </>
  );
};

export default GoodsTransferDetailPage;