import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { GoodsReceiptHeaderDetails, getGoodsReceipts, GoodsReceiptStatus, GoodsReceiptType } from '../../lib/supabase/goodsReceipt';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardFooter } from '../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../components/ui/table';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import { PlusCircle, Eye, Search } from 'lucide-react';

const GR_STATUSES: GoodsReceiptStatus[] = ['Draft', 'Created', 'Receiving', 'Received', 'Completed', 'Cancelled'];
const GR_TYPES: GoodsReceiptType[] = ['PO', 'Transfer', 'Return', 'Manual'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: GoodsReceiptStatus | 'All';
  receipt_type: GoodsReceiptType | 'All';
}

const GoodsReceiptPage: React.FC = () => {
  const [receipts, setReceipts] = useState<GoodsReceiptHeaderDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', receipt_type: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getGoodsReceipts();
      setReceipts(data);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch goods receipts.";
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);
  
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const searchTermFromUrl = params.get('searchTerm');
    if (searchTermFromUrl) {
      handleFilterChange('searchTerm', searchTermFromUrl);
    }
  }, [location.search]);

  const filteredReceipts = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return receipts.filter(r => 
      (r.receipt_no.toLowerCase().includes(lowercasedSearchTerm) ||
       (r.ref_no && r.ref_no.toLowerCase().includes(lowercasedSearchTerm))) &&
      (filters.status === 'All' || r.status === filters.status) &&
      (filters.receipt_type === 'All' || r.receipt_type === filters.receipt_type)
    );
  }, [receipts, filters]);

  const totalPages = Math.ceil(filteredReceipts.length / ITEMS_PER_PAGE);
  const paginatedReceipts = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredReceipts.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredReceipts, currentPage]);
  
  const getStatusBadgeVariant = (status: GoodsReceiptStatus) => {
    switch (status) {
        case 'Draft': return 'outline';
        case 'Completed': return 'success';
        case 'Cancelled': return 'destructive';
        default: return 'default';
    }
  };

  const renderSkeleton = () => [...Array(8)].map((_, i) => (
    <TableRow key={i}>
      <TableCell><Skeleton className="h-4 w-full" /></TableCell>
      <TableCell><Skeleton className="h-4 w-full" /></TableCell>
      <TableCell><Skeleton className="h-4 w-full" /></TableCell>
      <TableCell><Skeleton className="h-4 w-full" /></TableCell>
      <TableCell><Skeleton className="h-4 w-full" /></TableCell>
      <TableCell><Skeleton className="h-4 w-full" /></TableCell>
      <TableCell><Skeleton className="h-4 w-full" /></TableCell>
    </TableRow>
  ));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Goods Receipt</h1>
          <p className="text-sm text-gray-500">Manage all incoming inventory transactions.</p>
        </div>
        <Button onClick={() => navigate('/dashboard/warehouse/goods-receipt/new')}>
          <PlusCircle className="mr-2 h-4 w-4"/> Create GR
        </Button>
      </div>
      
      <Card>
        <div className="p-4 border-b">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="relative md:col-span-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <Input 
                        placeholder="Filter by Receipt No or Reference No..." 
                        value={filters.searchTerm} 
                        onChange={e => handleFilterChange('searchTerm', e.target.value)}
                        className="pl-9"
                    />
                </div>
                <Select value={filters.receipt_type} onChange={e => handleFilterChange('receipt_type', e.target.value)}>
                    <option value="All">All Types</option>
                    {GR_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                </Select>
                <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                    <option value="All">All Statuses</option>
                    {GR_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </Select>
            </div>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Receipt No</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reference No</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? renderSkeleton() :
                error ? (<TableRow><TableCell colSpan={7} className="text-center text-red-500">{error}</TableCell></TableRow>) 
                : paginatedReceipts.length === 0 ? (<TableRow><TableCell colSpan={7} className="text-center">No Goods Receipts found.</TableCell></TableRow>) 
                : (
                  paginatedReceipts.map((r) => (
                    <TableRow key={r.id} onDoubleClick={() => navigate(`/dashboard/warehouse/goods-receipt/${r.id}`)} className="cursor-pointer">
                      <TableCell className="font-medium">{r.receipt_no}</TableCell>
                      <TableCell>{r.receipt_type}</TableCell>
                      <TableCell><Badge variant={getStatusBadgeVariant(r.status)}>{r.status}</Badge></TableCell>
                      <TableCell>{r.ref_no || 'N/A'}</TableCell>
                      <TableCell>{r.destination_warehouse?.wh_name || r.wh_code}</TableCell>
                      <TableCell>{new Date(r.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/warehouse/goods-receipt/${r.id}`)}} aria-label="View Details">
                            <Eye className="h-4 w-4" />
                          </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
            </TableBody>
          </Table>
        </CardContent>
         {totalPages > 0 && (
            <CardFooter className="flex items-center justify-between p-4 border-t">
                <div className="text-sm text-gray-500">
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredReceipts.length)}</strong> of <strong>{filteredReceipts.length}</strong> receipts
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1}>Previous</Button>
                    <span className="text-sm">Page {currentPage} of {totalPages}</span>
                    <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages}>Next</Button>
                </div>
            </CardFooter>
        )}
      </Card>
    </div>
  );
};

export default GoodsReceiptPage;