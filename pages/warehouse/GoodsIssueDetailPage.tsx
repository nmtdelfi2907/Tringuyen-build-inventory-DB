

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
    FullGoodsIssue, 
    getGoodsIssueById, 
    addOrUpdateGoodsIssue, 
    updateGoodsIssueStatus,
    GoodsIssueStatus
} from '../../lib/supabase/goodsIssue';
import { useToast } from '../../contexts/ToastContext';
import { Skeleton } from '../../components/ui/skeleton';
import GoodsIssueDetailView from './goods-issue/GoodsIssueDetailView';
import GoodsIssueEditView from './goods-issue/GoodsIssueEditView';

const GoodsIssueDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [issue, setIssue] = useState<FullGoodsIssue | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isNew = id === 'new';

  const fetchData = useCallback(async () => {
    if (isNew) {
      setIssue({
        header: {
          id: '', gi_no: 'NEW', issue_type: 'Manual', issue_mode: 'Summary',
          status: 'Draft', source_wh_code: '', 
          created_at: new Date().toISOString(), created_by: 'admin',
          source_warehouse: null, destination_warehouse: null, mdm_partner: null
        },
        lines: [], history: []
      });
      setIsLoading(false);
      return;
    }

    if (!id) { navigate('/dashboard/warehouse/goods-issue'); return; }

    try {
      setIsLoading(true);
      setError(null);
      const data = await getGoodsIssueById(id);
      if (!data) throw new Error('Goods Issue not found.');
      setIssue(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch goods issue details.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [id, isNew, navigate, showToast]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSave = async (
    issueData: FullGoodsIssue,
    targetStatus: 'Draft' | 'Created'
  ) => {
    // Always save as Draft first to get a stable ID
    const payload = {
        ...issueData,
        header: { ...issueData.header, status: 'Draft' as const }
    };

    try {
        const user = 'admin';
        // addOrUpdate will return the saved header with its new ID if it was new
        const { header: savedHeader } = await addOrUpdateGoodsIssue(payload, user);
        
        if (targetStatus === 'Draft') {
            showToast(`Goods Issue draft saved successfully!`, 'success');
            // Navigate to the new URL if it was a new draft
            if (isNew) {
                navigate(`/dashboard/warehouse/goods-issue/${savedHeader.id}`, { replace: true });
            } else {
                fetchData(); // Just refetch if editing an existing draft
            }
        } else if (targetStatus === 'Created') {
            showToast(`Draft saved, now creating and reserving stock...`, 'info');
            // Now, trigger the state change to 'Created' using the confirmed ID
            await handleStatusChange('Created', savedHeader.id);
            // handleStatusChange will show its own success toast and navigate/refetch
        }
    } catch(err) {
        const msg = err instanceof Error ? err.message : 'An unknown error occurred.';
        showToast(`Error saving: ${msg}`, 'error');
    }
  };

  const handleStatusChange = async (newStatus: GoodsIssueStatus, issueId: string = id!) => {
    if (!issueId || issueId === 'new') return;
    try {
        await updateGoodsIssueStatus(issueId, newStatus, 'admin');
        
        if (newStatus === 'Completed') {
            showToast('Goods Issue completed and inventory updated!', 'success');
        } else {
            showToast(`Status updated to ${newStatus}`, 'success');
        }
        
        if (id === 'new' && newStatus === 'Created') {
             navigate(`/dashboard/warehouse/goods-issue/${issueId}`, { replace: true });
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
  if (!issue) return null;

  const isEditable = issue.header.status === 'Draft' || isNew;

  return (
    <>
      {isEditable ? (
        <GoodsIssueEditView issue={issue} onSave={handleSave} />
      ) : (
        <GoodsIssueDetailView issue={issue} onStatusChange={handleStatusChange} />
      )}
    </>
  );
};

export default GoodsIssueDetailPage;