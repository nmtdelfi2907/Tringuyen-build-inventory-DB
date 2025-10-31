import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AggregatedOnhandRecord, getAggregatedOnhand } from '../../lib/supabase/onhand';
import { Warehouse, getWarehouses } from '../../lib/supabase/warehouse';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../components/ui/table';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator } from '../../components/ui/dropdown-menu';
import { Skeleton } from '../../components/ui/skeleton';
import { Search, ChevronDown, Download } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Label } from '../../components/ui/label';

const TRACKING_TYPES = ['Serial', 'Lot', 'None'];
const ITEMS_PER_PAGE = 10;

type OnhandColumn = keyof AggregatedOnhandRecord | 'actions';

const COLUMN_CONFIG: Record<string, { label: string, defaultVisible: boolean }> = {
    model_name: { label: 'Model', defaultVisible: true },
    tracking_type: { label: 'Tracking Type', defaultVisible: true },
    wh_name: { label: 'Warehouse', defaultVisible: true },
    qty_onhand: { label: 'Onhand Qty', defaultVisible: true },
    qty_reserved: { label: 'Reserved Qty', defaultVisible: true },
    qty_available: { label: 'Available Qty', defaultVisible: true },
};

const OnhandPage: React.FC = () => {
  const [summary, setSummary] = useState<AggregatedOnhandRecord[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({ searchTerm: '', wh_code: 'All', tracking_type: 'All' });
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key].defaultVisible }), {})
  );
  const [currentPage, setCurrentPage] = useState(1);

  const { showToast } = useToast();
  const navigate = useNavigate();
  
  const handleFilterChange = (filterName: keyof typeof filters, value: string) => {
    setFilters(f => ({ ...f, [filterName]: value }));
    setCurrentPage(1);
  };

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [summaryData, warehouseData] = await Promise.all([
          getAggregatedOnhand({wh_code: filters.wh_code, tracking_type: filters.tracking_type}),
          getWarehouses()
      ]);
      setSummary(summaryData);
      setWarehouses(warehouseData.filter(w => w.status === 'Active'));
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch on-hand summary.";
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast, filters.wh_code, filters.tracking_type]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredAndSearchedSummary = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    if (!lowercasedSearchTerm) return summary;
    return summary.filter(r => 
      r.model_code.toLowerCase().includes(lowercasedSearchTerm) ||
      r.model_name.toLowerCase().includes(lowercasedSearchTerm)
    );
  }, [summary, filters.searchTerm]);

  const totalPages = Math.ceil(filteredAndSearchedSummary.length / ITEMS_PER_PAGE);
  const paginatedSummary = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredAndSearchedSummary.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredAndSearchedSummary, currentPage]);
  
  const stats = useMemo(() => {
    const totalOnhand = summary.reduce((acc, item) => acc + item.qty_onhand, 0);
    const totalReserved = summary.reduce((acc, item) => acc + item.qty_reserved, 0);
    const uniqueModels = new Set(summary.map(item => item.model_code)).size;
    return { totalOnhand, totalReserved, uniqueModels };
  }, [summary]);

  const handleRowClick = (record: AggregatedOnhandRecord) => {
    navigate(`/dashboard/warehouse/onhand/${record.model_code}/${record.wh_code}`);
  };

  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility).filter(([_, v]) => v).map(([k]) => k);
    const headers = visibleColumns.map(key => COLUMN_CONFIG[key].label).join(',');
    const rows = filteredAndSearchedSummary.map(row => 
      visibleColumns.map(key => {
        const value = row[key as keyof AggregatedOnhandRecord] ?? '';
        return `"${String(value).replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');
    const csv = `${headers}\n${rows}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `onhand_stock_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    showToast('Exported to CSV!', 'success');
  };

  const renderSkeleton = () => [...Array(10)].map((_, i) => (
    <TableRow key={i}>
      {Object.values(columnVisibility).map((visible, j) => visible ? <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell> : null)}
    </TableRow>
  ));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Onhand Stock</h1>
        <p className="text-sm text-gray-500">View aggregated on-hand inventory across all warehouses.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Onhand Qty</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-24"/> : stats.totalOnhand}</div></CardContent></Card>
        <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Reserved Qty</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-24"/> : stats.totalReserved}</div></CardContent></Card>
        <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Unique Models</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-24"/> : stats.uniqueModels}</div></CardContent></Card>
      </div>

      <Card>
        <div className="p-4 border-b">
            <div className="flex flex-col md:flex-row items-center gap-2">
                <div className="relative w-full md:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <Input placeholder="Filter by Model Code or Name..." value={filters.searchTerm} onChange={e => handleFilterChange('searchTerm', e.target.value)} className="pl-9 w-full"/>
                </div>
                <Select value={filters.wh_code} onChange={e => handleFilterChange('wh_code', e.target.value)} className="w-full md:w-auto">
                    <option value="All">All Warehouses</option>
                    {warehouses.map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}
                </Select>
                <Select value={filters.tracking_type} onChange={e => handleFilterChange('tracking_type', e.target.value)} className="w-full md:w-auto">
                    <option value="All">All Tracking</option>
                    {TRACKING_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </Select>
                <div className="flex items-center gap-2 w-full md:w-auto md:ml-auto">
                     <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="outline">Columns <ChevronDown className="ml-2 h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {Object.entries(COLUMN_CONFIG).map(([key, { label }]) => (
                                <div key={key} className="flex items-center px-2 py-1.5 text-sm"><Checkbox id={`col-${key}`} checked={columnVisibility[key]} onClick={() => setColumnVisibility(p => ({...p, [key]: !p[key]}))} /><Label htmlFor={`col-${key}`} className="ml-2 cursor-pointer">{label}</Label></div>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <Button variant="outline" onClick={handleExportCSV}><Download className="mr-2 h-4 w-4"/> Export CSV</Button>
                </div>
            </div>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                 {Object.entries(columnVisibility).map(([key, visible]) => visible && <TableHead key={key}>{COLUMN_CONFIG[key].label}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? renderSkeleton() : error ? (<TableRow><TableCell colSpan={Object.values(columnVisibility).filter(v=>v).length} className="text-center text-red-500">{error}</TableCell></TableRow>) 
                : paginatedSummary.length === 0 ? (<TableRow><TableCell colSpan={Object.values(columnVisibility).filter(v=>v).length} className="text-center">No on-hand inventory found.</TableCell></TableRow>) 
                : (
                  paginatedSummary.map((r) => (
                    <TableRow key={`${r.model_code}-${r.wh_code}`} onClick={() => handleRowClick(r)} className="cursor-pointer">
                      {columnVisibility.model_name && <TableCell><div className="font-medium">{r.model_name}</div><div className="text-xs text-gray-500">{r.model_code}</div></TableCell>}
                      {columnVisibility.tracking_type && <TableCell><Badge variant="outline">{r.tracking_type}</Badge></TableCell>}
                      {columnVisibility.wh_name && <TableCell><div className="font-medium">{r.wh_name}</div><div className="text-xs text-gray-500">{r.wh_code}</div></TableCell>}
                      {columnVisibility.qty_onhand && <TableCell className="font-medium">{r.qty_onhand}</TableCell>}
                      {columnVisibility.qty_reserved && <TableCell className="text-orange-600">{r.qty_reserved}</TableCell>}
                      {columnVisibility.qty_available && <TableCell className="text-green-600 font-semibold">{r.qty_available}</TableCell>}
                    </TableRow>
                  ))
                )}
            </TableBody>
          </Table>
        </CardContent>
         {totalPages > 0 && (
            <CardFooter className="flex items-center justify-between p-4 border-t">
                <div className="text-sm text-gray-500">
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredAndSearchedSummary.length)}</strong> of <strong>{filteredAndSearchedSummary.length}</strong> records
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                    >
                        Previous
                    </Button>
                    <span className="text-sm">Page {currentPage} of {totalPages}</span>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                    >
                        Next
                    </Button>
                </div>
            </CardFooter>
        )}
      </Card>
    </div>
  );
};

export default OnhandPage;