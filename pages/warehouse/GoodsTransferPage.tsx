import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoodsTransferHeaderDetails, getGoodsTransfers, GoodsTransferStatus } from '../../lib/supabase/goodsTransfer';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardFooter } from '../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../components/ui/table';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import { PlusCircle, Eye, Search } from 'lucide-react';
import { format } from 'date-fns';

const GT_STATUSES: GoodsTransferStatus[] = ['Draft', 'Created', 'Exporting', 'In Transit', 'Receiving', 'Awaiting Resolution', 'Completed', 'Cancelled'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: GoodsTransferStatus | 'All';
}

const GoodsTransferPage: React.FC = () => {
  const [transfers, setTransfers] = useState<GoodsTransferHeaderDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getGoodsTransfers();
      setTransfers(data);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch goods transfers.";
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredTransfers = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return transfers.filter(t => 
      (t.gt_no.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || t.status === filters.status)
    );
  }, [transfers, filters]);

  const totalPages = Math.ceil(filteredTransfers.length / ITEMS_PER_PAGE);
  const paginatedTransfers = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredTransfers.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredTransfers, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };
  
  const getStatusBadgeVariant = (status: GoodsTransferStatus): 'default' | 'success' | 'destructive' | 'info' | 'warning' | 'outline' => {
    switch (status) {
        case 'Draft': return 'outline';
        case 'Completed': return 'success';
        case 'Cancelled': return 'destructive';
        case 'Awaiting Resolution': return 'warning';
        case 'In Transit': case 'Receiving': case 'Exporting': return 'info';
        default: return 'default';
    }
  };

  const renderSkeleton = () => [...Array(8)].map((_, i) => (
    <TableRow key={i}>
      {[...Array(7)].map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}
    </TableRow>
  ));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Goods Transfer</h1>
          <p className="text-sm text-gray-500">Manage inventory movements between warehouses.</p>
        </div>
        <Button onClick={() => navigate('/dashboard/warehouse/goods-transfer/new')}>
          <PlusCircle className="mr-2 h-4 w-4"/> Create GT
        </Button>
      </div>
      
      <Card>
        <div className="p-4 border-b">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="relative md:col-span-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <Input 
                        placeholder="Filter by Transfer No..." 
                        value={filters.searchTerm} 
                        onChange={e => handleFilterChange('searchTerm', e.target.value)}
                        className="pl-9"
                    />
                </div>
                <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                    <option value="All">All Statuses</option>
                    {GT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </Select>
            </div>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transfer No</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Source Warehouse</TableHead>
                <TableHead>Destination Warehouse</TableHead>
                <TableHead>GI Ref.</TableHead>
                <TableHead>GR Ref.</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? renderSkeleton() :
                error ? (<TableRow><TableCell colSpan={8} className="text-center text-red-500">{error}</TableCell></TableRow>) 
                : paginatedTransfers.length === 0 ? (<TableRow><TableCell colSpan={8} className="text-center">No Goods Transfers found.</TableCell></TableRow>) 
                : (
                  paginatedTransfers.map((t) => (
                    <TableRow key={t.id} onDoubleClick={() => navigate(`/dashboard/warehouse/goods-transfer/${t.id}`)} className="cursor-pointer">
                      <TableCell className="font-medium">{t.gt_no}</TableCell>
                      <TableCell><Badge variant={getStatusBadgeVariant(t.status)}>{t.status}</Badge></TableCell>
                      <TableCell>{t.source_warehouse?.wh_name || t.source_wh_code}</TableCell>
                      <TableCell>{t.destination_warehouse?.wh_name || t.destination_wh_code}</TableCell>
                      <TableCell>{t.associated_gis?.[0]?.gi_no || 'N/A'}</TableCell>
                      <TableCell>{t.associated_grs?.[0]?.receipt_no || 'N/A'}</TableCell>
                      <TableCell>{format(new Date(t.created_at), 'Pp')}</TableCell>
                      <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => navigate(`/dashboard/warehouse/goods-transfer/${t.id}`)} aria-label="View">
                            <Eye className="h-4 w-4" />
                          </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
            </TableBody>
          </Table>
        </CardContent>
         {totalPages > 1 && (
            <CardFooter className="flex items-center justify-between p-4 border-t">
                <div className="text-sm text-gray-500">
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredTransfers.length)}</strong> of <strong>{filteredTransfers.length}</strong> transfers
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

export default GoodsTransferPage;