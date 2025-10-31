import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { InventoryCountHeaderWithDetails, getInventoryCounts, InventoryCountStatus } from '../../lib/supabase/inventoryCount';
import { Warehouse, getWarehouses } from '../../lib/supabase/warehouse';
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

const IC_STATUSES: InventoryCountStatus[] = ['Draft', 'Created', 'Counting', 'Counted', 'Completed', 'Cancelled'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: InventoryCountStatus | 'All';
  wh_code: string | 'All';
}

const InventoryCountPage: React.FC = () => {
  const [counts, setCounts] = useState<InventoryCountHeaderWithDetails[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', wh_code: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [data, whData] = await Promise.all([getInventoryCounts(), getWarehouses()]);
      setCounts(data);
      setWarehouses(whData.filter(w => w.status === 'Active'));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch inventory counts.";
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredCounts = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return counts.filter(c => 
      (c.count_no.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || c.status === filters.status) &&
      (filters.wh_code === 'All' || c.wh_code === filters.wh_code)
    );
  }, [counts, filters]);

  const totalPages = Math.ceil(filteredCounts.length / ITEMS_PER_PAGE);
  const paginatedCounts = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredCounts.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredCounts, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };
  
  const getStatusBadgeVariant = (status: InventoryCountStatus) => {
    switch (status) {
        case 'Draft': return 'outline';
        case 'Completed': return 'success';
        case 'Cancelled': return 'destructive';
        default: return 'default';
    }
  };
  
  const getScopeSummary = (scope: string[] | null | undefined): string => {
    if (!scope || scope.length === 0) return 'Full Warehouse';
    if (scope.length === 1) return scope[0];
    return `${scope.length} locations`;
  }

  const renderSkeleton = () => [...Array(8)].map((_, i) => (
    <TableRow key={i}>
      {[...Array(7)].map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}
    </TableRow>
  ));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Inventory Count</h1>
          <p className="text-sm text-gray-500">Manage and perform physical inventory counts.</p>
        </div>
        <Button onClick={() => navigate('/dashboard/warehouse/inventory-count/new')}>
          <PlusCircle className="mr-2 h-4 w-4"/> Create Count
        </Button>
      </div>
      
      <Card>
        <div className="p-4 border-b">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="relative md:col-span-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <Input placeholder="Filter by Count No..." value={filters.searchTerm} onChange={e => handleFilterChange('searchTerm', e.target.value)} className="pl-9" />
                </div>
                <Select value={filters.wh_code} onChange={e => handleFilterChange('wh_code', e.target.value)}>
                    <option value="All">All Warehouses</option>
                    {warehouses.map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}
                </Select>
                <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                    <option value="All">All Statuses</option>
                    {IC_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </Select>
            </div>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Count No</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Snapshot Time</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? renderSkeleton() :
                error ? (<TableRow><TableCell colSpan={7} className="text-center text-red-500">{error}</TableCell></TableRow>) 
                : paginatedCounts.length === 0 ? (<TableRow><TableCell colSpan={7} className="text-center">No Inventory Counts found.</TableCell></TableRow>) 
                : (
                  paginatedCounts.map((c) => (
                    <TableRow key={c.id} onDoubleClick={() => navigate(`/dashboard/warehouse/inventory-count/${c.id}`)} className="cursor-pointer">
                      <TableCell className="font-medium">{c.count_no}</TableCell>
                      <TableCell><Badge variant={getStatusBadgeVariant(c.status)}>{c.status}</Badge></TableCell>
                      <TableCell>{c.mdm_warehouse?.wh_name || c.wh_code}</TableCell>
                      <TableCell>{getScopeSummary(c.scope_location_ids)}</TableCell>
                      <TableCell>{c.snapshot_time ? format(new Date(c.snapshot_time), 'Pp') : 'N/A'}</TableCell>
                      <TableCell>{format(new Date(c.created_at), 'Pp')}</TableCell>
                      <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => navigate(`/dashboard/warehouse/inventory-count/${c.id}`)} aria-label="View">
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
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredCounts.length)}</strong> of <strong>{filteredCounts.length}</strong> records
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

export default InventoryCountPage;