import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    FullInventoryCount, 
    InventoryCountStatus, 
    InventoryCountLineWithDetails, 
    InventoryCountLineDetail,
    getInventoryCountLineDetails
} from '../../../lib/supabase/inventoryCount';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell, TableFooter } from '../../../components/ui/table';
import { Badge } from '../../../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { ArrowLeft, Printer, Download, Ban, ThumbsUp, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { Skeleton } from '../../../components/ui/skeleton';


const ITEMS_PER_PAGE = 10;

const LineDetailDialog: React.FC<{ line: InventoryCountLineWithDetails, isOpen: boolean, onClose: () => void }> = ({ line, isOpen, onClose }) => {
    const [details, setDetails] = useState<InventoryCountLineDetail[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [currentPage, setCurrentPage] = useState(1);

    useEffect(() => {
        if (isOpen && line?.id) {
            const fetchDetails = async () => {
                setIsLoading(true);
                setError(null);
                try {
                    const data = await getInventoryCountLineDetails(line.id);
                    setDetails(data);
                } catch (err) {
                    const message = err instanceof Error ? err.message : "Failed to load line details.";
                    setError(message);
                } finally {
                    setIsLoading(false);
                }
            };
            fetchDetails();
            setCurrentPage(1); // Reset page on new line
        }
    }, [isOpen, line?.id]);

    const { extra, missing } = useMemo(() => {
        return details.reduce((acc, item) => {
            if (item.difference > 0) acc.extra += item.difference;
            if (item.difference < 0) acc.missing += Math.abs(item.difference);
            return acc;
        }, { extra: 0, missing: 0 });
    }, [details]);
    
    const getDiffBadgeVariant = (diff: number): 'success' | 'destructive' | 'default' => {
        if (diff > 0) return 'success';
        if (diff < 0) return 'destructive';
        return 'default';
    }

    if (!isOpen) return null;

    const totalPages = Math.ceil(details.length / ITEMS_PER_PAGE);
    const paginatedDetails = details.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    const renderContent = () => {
        if (isLoading) {
            return (
                <div className="space-y-2 p-4">
                    {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
                </div>
            );
        }

        if (error) {
            return <div className="text-center p-10 text-red-500">{error}</div>;
        }

        if (details.length === 0) {
            return (
                <div className="text-center p-10 text-gray-500">No granular data available for comparison.</div>
            );
        }
        return (
            <Table>
                <TableHeader><TableRow>
                    <TableHead>Serial/Lot</TableHead>
                    <TableHead>System Qty</TableHead>
                    <TableHead>Counted Qty</TableHead>
                    <TableHead>Difference</TableHead>
                    <TableHead>Counter</TableHead>
                    <TableHead>Count Time</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                    {paginatedDetails.map(d => (
                        <TableRow key={d.tracking_code}>
                            <TableCell>{d.tracking_code}</TableCell>
                            <TableCell>{d.system_qty}</TableCell>
                            <TableCell>{d.counted_qty}</TableCell>
                            <TableCell>
                                <Badge variant={getDiffBadgeVariant(d.difference)}>
                                    {d.difference > 0 ? `+${d.difference}`: d.difference}
                                </Badge>
                            </TableCell>
                            <TableCell>{d.counter || 'N/A'}</TableCell>
                            <TableCell>{d.count_time ? format(new Date(d.count_time), 'P p') : 'N/A'}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        );
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-4xl">
                <DialogHeader>
                    <DialogTitle>Line Details - {line.model_code} at {line.loc_code}</DialogTitle>
                </DialogHeader>
                <div className="py-4 space-y-4">
                    <div className="grid grid-cols-3 gap-4 text-sm p-4 rounded-lg bg-gray-50 dark:bg-gray-900">
                        <div><span className="font-medium text-gray-500 block">Model</span><span className="font-semibold">{line.mdm_model_goods?.model_name}</span></div>
                        <div><span className="font-medium text-gray-500 block">Tracking Type</span><span className="font-semibold">{line.tracking_type}</span></div>
                        <div><span className="font-medium text-gray-500 block">Location</span><span className="font-semibold">{line.loc_code}</span></div>
                    </div>

                    <div className="border rounded-lg overflow-hidden">
                        <div className="max-h-[50vh] overflow-y-auto">
                           {renderContent()}
                        </div>
                         {totalPages > 1 && (
                            <div className="flex items-center justify-end space-x-2 p-4 border-t dark:border-gray-800">
                                <span className="text-sm text-gray-500">Page {currentPage} of {totalPages}</span>
                                <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}>Previous</Button>
                                <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}>Next</Button>
                            </div>
                        )}
                    </div>
                    
                    {details.length > 0 && (
                        <div className="grid grid-cols-2 gap-4 text-center p-4 rounded-lg border dark:border-gray-800">
                            <div>
                                <p className="text-sm font-medium text-gray-500">Total Extra Qty</p>
                                <p className="text-xl font-bold text-green-600">{extra}</p>
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-500">Total Missing Qty</p>
                                <p className="text-xl font-bold text-red-600">{missing}</p>
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

interface DetailViewProps {
  count: FullInventoryCount;
  onStatusChange: (newStatus: InventoryCountStatus) => void;
}

const InventoryCountDetailView: React.FC<DetailViewProps> = ({ count, onStatusChange }) => {
  const navigate = useNavigate();
  const { header, lines, history } = count;
  const [detailLine, setDetailLine] = useState<InventoryCountLineWithDetails | null>(null);

  const getStatusBadgeVariant = (status: InventoryCountStatus): 'default' | 'success' | 'destructive' | 'info' | 'warning' | 'outline' => {
    switch (status) {
        case 'Draft': return 'outline';
        case 'Created': return 'warning';
        case 'Counting': return 'info';
        case 'Counted': return 'info';
        case 'Completed': return 'success';
        case 'Cancelled': return 'destructive';
        default: return 'default';
    }
  };

  const getDiffColor = (diff: number | null | undefined) => {
      if (diff === null || diff === undefined) return '';
      if (diff > 0) return 'text-green-600 font-semibold';
      if (diff < 0) return 'text-red-600 font-semibold';
      return 'text-gray-500';
  }

  const totals = lines.reduce((acc, line) => {
      acc.system += line.system_qty || 0;
      acc.counted += line.counted_qty || 0;
      return acc;
  }, { system: 0, counted: 0 });
  const totalDiff = totals.counted - totals.system;

  const renderActionButtons = () => {
    switch (header.status) {
        case 'Counted':
            return <Button variant="success" onClick={() => onStatusChange('Completed')}><ThumbsUp className="mr-2 h-4 w-4"/> Approve</Button>;
        case 'Draft':
        case 'Created':
        case 'Counting':
             return <Button variant="destructive" onClick={() => onStatusChange('Cancelled')}><Ban className="mr-2 h-4 w-4"/> Cancel</Button>;
        case 'Completed':
        case 'Cancelled':
        default:
            return null;
    }
  };

  return (
    <div className="space-y-6">
        <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate('/dashboard/warehouse/inventory-count')}>
                <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
                <h1 className="text-2xl font-bold">Inventory Count Details</h1>
                <p className="text-sm text-gray-500">Viewing count {header.count_no}.</p>
            </div>
             <div className="ml-auto flex items-center gap-2">
                <Button variant="outline"><Printer className="mr-2 h-4 w-4"/> Print</Button>
                <Button variant="outline"><Download className="mr-2 h-4 w-4"/> Export</Button>
             </div>
        </div>
      
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Header Information</CardTitle>
                        <CardDescription>
                            Snapshot of on-hand inventory taken on {header.snapshot_time ? format(new Date(header.snapshot_time), 'P p') : 'N/A'}.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6 text-sm">
                            <div><span className="font-medium text-gray-500 block">Count No</span><span className="font-semibold">{header.count_no}</span></div>
                            <div><span className="font-medium text-gray-500 block">Status</span><Badge variant={getStatusBadgeVariant(header.status)}>{header.status}</Badge></div>
                            <div><span className="font-medium text-gray-500 block">Warehouse</span><span className="font-semibold">{header.mdm_warehouse?.wh_name || header.wh_code}</span></div>
                            <div><span className="font-medium text-gray-500 block">Created By</span><span className="font-semibold">{header.created_by}</span></div>
                            <div><span className="font-medium text-gray-500 block">Created At</span><span className="font-semibold">{format(new Date(header.created_at), 'P p')}</span></div>
                            <div><span className="font-medium text-gray-500 block">Type</span><span className="font-semibold">{header.count_type}</span></div>
                            <div><span className="font-medium text-gray-500 block">Scope</span><span className="font-semibold">{header.scope_type}</span></div>
                        </div>
                        {header.note && (
                            <div className="mt-4 border-t dark:border-gray-800 pt-4">
                                <h4 className="font-medium text-gray-500 text-sm block mb-1">Notes</h4>
                                <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{header.note}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Line Items ({lines.length})</CardTitle></CardHeader>
                    <CardContent className="p-0">
                        <div className="max-h-[60vh] overflow-y-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>#</TableHead>
                                    <TableHead>Model (SKU)</TableHead>
                                    <TableHead>Location</TableHead>
                                    <TableHead>Tracking Type</TableHead>
                                    <TableHead>System Qty</TableHead>
                                    <TableHead>Counted Qty</TableHead>
                                    <TableHead>Difference</TableHead>
                                    <TableHead>Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {lines.map(line => {
                                    const diff = line.diff_qty ?? ((line.counted_qty ?? 0) - line.system_qty);
                                    return (
                                        <TableRow key={line.id}>
                                            <TableCell>{line.line_no}</TableCell>
                                            <TableCell>
                                                <div className="font-medium">{line.mdm_model_goods?.model_name || line.model_code}</div>
                                                <div className="text-xs text-gray-500">{line.model_code}</div>
                                            </TableCell>
                                            <TableCell>{line.loc_code}</TableCell>
                                            <TableCell>{line.tracking_type || 'N/A'}</TableCell>
                                            <TableCell>{line.system_qty}</TableCell>
                                            <TableCell>{line.counted_qty ?? 0}</TableCell>
                                            <TableCell className={getDiffColor(diff)}>{diff > 0 ? `+${diff}` : diff}</TableCell>
                                            <TableCell>
                                              {(['Created', 'Counting', 'Counted', 'Completed'].includes(header.status)) && (
                                                <Button variant="ghost" size="icon" onClick={() => setDetailLine(line)}>
                                                    <Eye className="h-4 w-4" />
                                                </Button>
                                              )}
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                             <TableFooter>
                                <TableRow>
                                    <TableCell colSpan={5} className="text-right font-semibold">Totals</TableCell>
                                    <TableCell className="font-semibold">{totals.system}</TableCell>
                                    <TableCell className="font-semibold">{totals.counted}</TableCell>
                                    <TableCell className={`font-bold ${totalDiff > 0 ? 'text-green-600' : totalDiff < 0 ? 'text-red-600' : ''}`}>
                                        {totalDiff > 0 ? `+${totalDiff}` : totalDiff}
                                    </TableCell>
                                    <TableCell />
                                </TableRow>
                            </TableFooter>
                        </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
            
            <div className="lg:col-span-1 space-y-6">
                <Card>
                    <CardHeader><CardTitle>Status & History</CardTitle></CardHeader>
                    <CardContent>
                         {history && history.length > 0 ? (
                            <ul className="space-y-4">
                                {history.map((h, index) => (
                                    <li key={h.id} className="relative pl-6">
                                        <div className={`absolute left-0 top-1 w-3 h-3 rounded-full ${index === 0 ? 'bg-blue-500 ring-4 ring-blue-500/30' : 'bg-gray-300 dark:bg-gray-600'}`}></div>
                                        {index < history.length - 1 && <div className="absolute left-[5px] top-[17px] bottom-0 w-px bg-gray-200 dark:bg-gray-700"></div>}
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="text-sm font-semibold">By {h.changed_by}</p>
                                                <p className="text-xs text-gray-500">{format(new Date(h.changed_at), 'P p')}</p>
                                            </div>
                                            <div>
                                                <Badge variant={getStatusBadgeVariant(h.new_status)}>{h.new_status}</Badge>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                         ) : (<p className="text-sm text-gray-500">No history events.</p>)}
                    </CardContent>
                </Card>
                <Card>
                     <CardHeader><CardTitle>Warehouse Information</CardTitle></CardHeader>
                     <CardContent className="text-sm space-y-1">
                        <p className="font-semibold">{header.mdm_warehouse?.wh_name || header.wh_code}</p>
                        <p className="text-gray-500">Branch: {header.mdm_warehouse?.mdm_branch?.branch_name || 'N/A'}</p>
                        <p className="text-gray-500">{header.mdm_warehouse?.address || 'N/A'}</p>
                     </CardContent>
                </Card>
            </div>
        </div>
        <div className="sticky bottom-0 -mx-8 -mb-8">
            <div className="bg-white/80 dark:bg-gray-950/80 backdrop-blur-sm p-4 border-t dark:border-gray-800 flex justify-end items-center gap-2">
                 {renderActionButtons()}
            </div>
        </div>

        {detailLine && (
            <LineDetailDialog
                line={detailLine}
                isOpen={!!detailLine}
                onClose={() => setDetailLine(null)}
            />
        )}
    </div>
  );
};

export default InventoryCountDetailView;