import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
    FullInventoryCount, 
    getInventoryCountById, 
    InventoryCountHeader,
    InventoryCountLine,
    upsertInventoryCountDraft,
    snapshotInventoryCount,
    completeInventoryCount,
    cancelInventoryCount,
    InventoryCountStatus,
} from '../../lib/supabase/inventoryCount';
import { useToast } from '../../contexts/ToastContext';
import { Skeleton } from '../../components/ui/skeleton';
import InventoryCountDetailView from './inventory-count/InventoryCountDetailView';
import InventoryCountEditView from './inventory-count/InventoryCountEditView';

const InventoryCountDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [count, setCount] = useState<FullInventoryCount | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isNew = id === 'new';
  const user = 'admin'; // Hardcoded for now

  const fetchData = useCallback(async () => {
    if (isNew) {
      setCount({
        header: {
          id: '',
          count_no: 'NEW',
          wh_code: '',
          status: 'Draft',
          count_type: 'Cycle',
          scope_type: 'Warehouse',
          scope_location_ids: [],
          scope_model_ids: [],
          snapshot_time: null,
          created_by: user,
          created_at: new Date().toISOString(),
          mdm_warehouse: null,
        },
        lines: [],
        history: [],
      });
      setIsLoading(false);
      return;
    }

    if (!id) {
        navigate('/dashboard/warehouse/inventory-count');
        return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const data = await getInventoryCountById(id);

      if (!data) {
        throw new Error('Inventory Count not found.');
      }
      setCount(data);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch inventory count details.';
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
    headerData: Partial<InventoryCountHeader>,
    linesData: Partial<InventoryCountLine>[],
    action: 'save' | 'snapshot'
  ): Promise<void> => {
    try {
        const savedId = await upsertInventoryCountDraft(
            { ...headerData, status: 'Draft'}, 
            linesData, 
            user
        );
        showToast(`Inventory count draft saved successfully!`, 'success');
        
        if (action === 'snapshot') {
            await snapshotInventoryCount(savedId, user);
            showToast(`Snapshot created successfully! The count is now active.`, 'success');
            navigate(`/dashboard/warehouse/inventory-count/${savedId}`, { replace: true });
        } else if (isNew) {
            navigate(`/dashboard/warehouse/inventory-count/${savedId}`, { replace: true });
        } else {
            fetchData();
        }
    } catch(err) {
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        showToast(`Error saving: ${errorMessage}`, 'error');
        throw err;
    }
  };

  const handleStatusChange = async (newStatus: InventoryCountStatus) => {
    if (!id || isNew) return;
    try {
      if (newStatus === 'Completed') {
        await completeInventoryCount(id, user);
        showToast('Inventory count completed successfully.', 'success');
      } else if (newStatus === 'Cancelled') {
        await cancelInventoryCount(id, user);
        showToast('Inventory count has been cancelled.', 'success');
      }
      // Other status changes are handled by device/other processes
      fetchData();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      showToast(`Error updating status: ${errorMessage}`, 'error');
    }
  };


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
  
  if (!count) {
    return null;
  }

  const isEditable = count.header.status === 'Draft' || isNew;

  return (
    <>
      {isEditable ? (
        <InventoryCountEditView 
          existingCount={count} 
          onSave={handleSave}
        />
      ) : (
        <InventoryCountDetailView count={count} onStatusChange={handleStatusChange} />
      )}
    </>
  );
};

export default InventoryCountDetailPage;