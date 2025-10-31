import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { GoodsIssueHeaderDetails, getGoodsIssues, GoodsIssueStatus, GoodsIssueType } from '../../lib/supabase/goodsIssue';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardFooter } from '../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../components/ui/table';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import { PlusCircle, Eye, Search } from 'lucide-react';

const GI_STATUSES: GoodsIssueStatus[] = ['Draft', 'Created', 'Picking', 'Picked', 'AdjustmentRequested', 'Completed', 'Cancelled'];
const GI_TYPES: GoodsIssueType[] = ['SO', 'Transfer', 'ReturnToSupplier', 'Manual'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: GoodsIssueStatus | 'All';
  issue_type: GoodsIssueType | 'All';
}

const GoodsIssuePage: React.FC = () => {
  const [issues, setIssues] = useState<GoodsIssueHeaderDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', issue_type: 'All' });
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
      const data = await getGoodsIssues();
      setIssues(data);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch goods issues.";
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

  const filteredIssues = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return issues.filter(i => 
      (i.gi_no.toLowerCase().includes(lowercasedSearchTerm) ||
       (i.ref_no && i.ref_no.toLowerCase().includes(lowercasedSearchTerm))) &&
      (filters.status === 'All' || i.status === filters.status) &&
      (filters.issue_type === 'All' || i.issue_type === filters.issue_type)
    );
  }, [issues, filters]);

  const totalPages = Math.ceil(filteredIssues.length / ITEMS_PER_PAGE);
  const paginatedIssues = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredIssues.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredIssues, currentPage]);
  
  const getStatusBadgeVariant = (status: GoodsIssueStatus) => {
    switch (status) {
        case 'Draft': return 'outline';
        case 'Completed': return 'success';
        case 'Cancelled': return 'destructive';
        case 'Picking':
        case 'Picked':
        case 'Created':
        case 'AdjustmentRequested':
            return 'default';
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
          <h1 className="text-2xl font-bold">Goods Issue</h1>
          <p className="text-sm text-gray-500">Manage all outgoing inventory transactions.</p>
        </div>
        <Button onClick={() => navigate('/dashboard/warehouse/goods-issue/new')}>
          <PlusCircle className="mr-2 h-4 w-4"/> Create GI
        </Button>
      </div>
      
      <Card>
        <div className="p-4 border-b">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="relative md:col-span-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <Input 
                        placeholder="Filter by Issue No or Reference No..." 
                        value={filters.searchTerm} 
                        onChange={e => handleFilterChange('searchTerm', e.target.value)}
                        className="pl-9"
                    />
                </div>
                <Select value={filters.issue_type} onChange={e => handleFilterChange('issue_type', e.target.value)}>
                    <option value="All">All Types</option>
                    {GI_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                </Select>
                <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                    <option value="All">All Statuses</option>
                    {GI_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </Select>
            </div>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Issue No</TableHead>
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
                : paginatedIssues.length === 0 ? (<TableRow><TableCell colSpan={7} className="text-center">No Goods Issues found.</TableCell></TableRow>) 
                : (
                  paginatedIssues.map((i) => (
                    <TableRow key={i.id} onDoubleClick={() => navigate(`/dashboard/warehouse/goods-issue/${i.id}`)} className="cursor-pointer">
                      <TableCell className="font-medium">{i.gi_no}</TableCell>
                      <TableCell>{i.issue_type}</TableCell>
                      <TableCell><Badge variant={getStatusBadgeVariant(i.status)}>{i.status}</Badge></TableCell>
                      <TableCell>{i.ref_no || 'N/A'}</TableCell>
                      <TableCell>{i.source_warehouse?.wh_name || i.source_wh_code}</TableCell>
                      <TableCell>{new Date(i.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/warehouse/goods-issue/${i.id}`)}} aria-label="View Details">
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
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredIssues.length)}</strong> of <strong>{filteredIssues.length}</strong> issues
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

export default GoodsIssuePage;