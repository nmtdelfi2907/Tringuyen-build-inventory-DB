import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FullGoodsIssue, GoodsIssueStatus, GoodsIssueLineWithDetails, getSystemReservedDetailsForLine, SystemReservedDetail } from '../../../lib/supabase/goodsIssue';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell, TableFooter } from '../../../components/ui/table';
import { Badge } from '../../../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { ArrowLeft, Edit, ThumbsUp, Ban, Eye, Truck, PackageCheck, AlertCircle, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

interface DetailViewProps {
  issue: FullGoodsIssue;
  onStatusChange: (newStatus: GoodsIssueStatus) => void;
}

const IssueDetailDialog: React.FC<{ line: GoodsIssueLineWithDetails, isOpen: boolean, onClose: () => void }> = ({ line, isOpen, onClose }) => {
    if (!isOpen) return null;
    const details = line.details || [];
    const trackingType = line.mdm_model_goods?.tracking_type;

    const renderContent = () => {
        if (details.length === 0) {
            return (
                <div className="text-center text-gray-500 py-4 px-6 bg-blue-50 dark:bg-gray-900 rounded-lg">
                    <p>No specific details have been recorded for this line.</p>
                    { line.qty_picked > 0 && <p className="text-xs mt-1">Picked details are typically recorded on a mobile device.</p> }
                </div>
            );
        }
        
        if (trackingType === 'Serial') {
            return (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Serial Number</TableHead>
                            <TableHead>Quantity</TableHead>
                            <TableHead>Recorded At</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {details.map(d => (
                            <TableRow key={d.id}>
                                <TableCell>{d.serial_number}</TableCell>
                                <TableCell>1</TableCell>
                                <TableCell>{format(new Date(d.created_at), 'P p')}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            );
        }
        
        if (trackingType === 'Lot') {
            return (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Lot Code</TableHead>
                            <TableHead>Quantity</TableHead>
                             <TableHead>Recorded At</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {details.map(d => (
                            <TableRow key={d.id}>
                                <TableCell>{d.lot_code}</TableCell>
                                <TableCell>{d.qty_planned}</TableCell>
                                <TableCell>{format(new Date(d.created_at), 'P p')}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            );
        }

        return <p className="text-center text-gray-500 py-4">No specific details to display for this tracking type.</p>;
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Details for: {line.mdm_model_goods?.model_name || line.model_code}</DialogTitle>
                </DialogHeader>
                <div className="py-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4 text-center p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                        <div>
                            <p className="text-sm text-gray-500">Qty Planned</p>
                            <p className="text-2xl font-bold">{line.qty_planned}</p>
                        </div>
                        <div>
                            <p className="text-sm text-gray-500">Qty Picked</p>
                            <p className="text-2xl font-bold">{line.qty_picked}</p>
                        </div>
                    </div>
                    <div className="max-h-[40vh] overflow-y-auto">
                        {renderContent()}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

// New Dialog to show System Reserved Details
const SystemReservedDetailDialog: React.FC<{ line: GoodsIssueLineWithDetails, isOpen: boolean, onClose: () => void }> = ({ line, isOpen, onClose }) => {
    const [details, setDetails] = useState<SystemReservedDetail[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchDetails = useCallback(async () => {
        setIsLoading(true);
        try {
            const data = await getSystemReservedDetailsForLine(line.id);
            setDetails(data);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    }, [line.id]);

    useEffect(() => {
        if (isOpen) {
            fetchDetails();
        }
    }, [isOpen, fetchDetails]);

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>System Reserved Items</DialogTitle>
                </DialogHeader>
                <div className="py-4 max-h-[60vh] overflow-y-auto">
                    {isLoading ? (
                        <div className="flex justify-center items-center h-40">
                            <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Serial / Lot Code</TableHead>
                                    <TableHead>Reserved Qty</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {details.length > 0 ? details.map((d, i) => (
                                    <TableRow key={`${d.tracking_code}-${i}`}>
                                        <TableCell>{d.tracking_code}</TableCell>
                                        <TableCell>{d.reserved_qty}</TableCell>
                                    </TableRow>
                                )) : (
                                    <TableRow>
                                        <TableCell colSpan={2} className="text-center">No reservation details found.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};


const GoodsIssueDetailView: React.FC<DetailViewProps> = ({ issue, onStatusChange }) => {
  const navigate = useNavigate();
  const { header, lines, history } = issue;
  const [detailLine, setDetailLine] = useState<GoodsIssueLineWithDetails | null>(null);
  const [systemDetailLine, setSystemDetailLine] = useState<GoodsIssueLineWithDetails | null>(null);

  const getStatusBadgeVariant = (status: GoodsIssueStatus): 'default' | 'success' | 'destructive' | 'info' | 'warning' | 'outline' => {
    switch (status) {
        case 'Draft': return 'outline';
        case 'Created': return 'warning';
        case 'Picking': return 'info';
        case 'Picked': return 'info';
        case 'Completed': return 'success';
        case 'Cancelled': return 'destructive';
        case 'AdjustmentRequested': return 'warning';
        default: return 'default';
    }
  };
  
  const totalPlanned = lines.reduce((sum, line) => sum + (line.qty_planned || 0), 0);
  const totalPicked = lines.reduce((sum, line) => sum + (line.qty_picked || 0), 0);
  
  const renderActionButtons = () => {
    switch (header.status) {
        case 'Created':
            return <>
                <Button variant="info" onClick={() => onStatusChange('Picking')}><Truck className="mr-2 h-4 w-4"/> Start</Button>
                <Button variant="destructive" onClick={() => onStatusChange('Cancelled')}><Ban className="mr-2 h-4 w-4"/> Cancel</Button>
            </>;
        case 'Picking':
            return <>
                <Button variant="success" onClick={() => onStatusChange('Picked')}><PackageCheck className="mr-2 h-4 w-4"/> Done</Button>
                <Button variant="destructive" onClick={() => onStatusChange('Cancelled')}><Ban className="mr-2 h-4 w-4"/> Cancel</Button>
            </>;
        case 'Picked':
             return <>
                <Button variant="success" onClick={() => onStatusChange('Completed')}><ThumbsUp className="mr-2 h-4 w-4"/> Approve</Button>
                <Button variant="warning" onClick={() => onStatusChange('AdjustmentRequested')}><AlertCircle className="mr-2 h-4 w-4"/> Adjust</Button>
                <Button variant="destructive" onClick={() => onStatusChange('Cancelled')}><Ban className="mr-2 h-4 w-4"/> Cancel</Button>
            </>;
        case 'Draft':
            return <Button variant="outline" onClick={() => navigate(`/dashboard/warehouse/goods-issue/${header.id}`)}><Edit className="mr-2 h-4 w-4"/> Edit</Button>;
        default:
            return null;
    }
  }

  return (
    <div className="space-y-6">
        <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate('/dashboard/warehouse/goods-issue')}>
                <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
                <h1 className="text-2xl font-bold">Goods Issue</h1>
                <p className="text-sm text-gray-500">Details of outgoing shipment transaction.</p>
            </div>
        </div>
      
        <div className="flex flex-col lg:flex-row gap-6">
            <div className="flex-grow space-y-6">
                 <Card>
                    <CardHeader><CardTitle>Header Information</CardTitle></CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6 text-sm">
                            <div><span className="font-medium text-gray-500 block">GI.No</span><span className="font-semibold">{header.gi_no}</span></div>
                            <div><span className="font-medium text-gray-500 block">Status</span><Badge variant={getStatusBadgeVariant(header.status)}>{header.status}</Badge></div>
                            <div><span className="font-medium text-gray-500 block">Type</span><span className="font-semibold">{header.issue_type}</span></div>
                             <div><span className="font-medium text-gray-500 block">Mode</span><span className="font-semibold">{header.issue_mode}</span></div>
                            <div><span className="font-medium text-gray-500 block">Reference</span><span className="font-semibold">{header.ref_no || 'N/A'}</span></div>
                            <div><span className="font-medium text-gray-500 block">Warehouse</span><span className="font-semibold">{header.source_warehouse?.wh_name || header.source_wh_code}</span></div>
                            {header.partner_code && <div><span className="font-medium text-gray-500 block">Partner</span><span className="font-semibold">{header.mdm_partner?.partner_name || header.partner_code}</span></div>}
                             <div><span className="font-medium text-gray-500 block">Created By</span><span className="font-semibold">{header.created_by}</span></div>
                            <div><span className="font-medium text-gray-500 block">Created At</span><span className="font-semibold">{format(new Date(header.created_at), 'P p')}</span></div>
                        </div>
                        {header.note && (
                            <div className="mt-4 pt-4 border-t dark:border-gray-800">
                                <h4 className="font-medium text-gray-500 text-sm block mb-1">Notes</h4>
                                <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{header.note}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Line Items ({lines.length})</CardTitle></CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Line</TableHead><TableHead>Model (SKU)</TableHead><TableHead>Tracking</TableHead>
                                    <TableHead>Qty Planned</TableHead><TableHead>Qty Picked</TableHead>
                                    <TableHead>Difference</TableHead><TableHead>Details</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {lines.map(line => {
                                    const canViewUserEnteredDetails = header.issue_mode === 'Detail';
                                    const canViewSystemReservedDetails = header.issue_mode === 'Summary' && ['Created', 'Picking', 'Picked', 'Completed'].includes(header.status);

                                    return (
                                    <TableRow key={line.id}>
                                        <TableCell>{line.line_no}</TableCell>
                                        <TableCell>
                                            <div className="font-medium">{line.mdm_model_goods?.model_name || line.model_code}</div>
                                            <div className="text-xs text-gray-500">{line.model_code}</div>
                                        </TableCell>
                                        <TableCell>{line.mdm_model_goods?.tracking_type || 'N/A'}</TableCell>
                                        <TableCell>{line.qty_planned}</TableCell>
                                        <TableCell>{line.qty_picked}</TableCell>
                                        <TableCell>{line.qty_planned - line.qty_picked}</TableCell>
                                        <TableCell>
                                          {canViewUserEnteredDetails && (
                                            <Button variant="ghost" size="icon" title="View user-entered details" onClick={() => setDetailLine(line)}>
                                                <Eye className="h-4 w-4" />
                                            </Button>
                                          )}
                                          {canViewSystemReservedDetails && (
                                            <Button variant="ghost" size="icon" title="View system-reserved items" onClick={() => setSystemDetailLine(line)}>
                                                <Eye className="h-4 w-4 text-sky-500" />
                                            </Button>
                                          )}
                                        </TableCell>
                                    </TableRow>
                                )})}
                            </TableBody>
                            <TableFooter>
                                <TableRow>
                                    <TableCell colSpan={3} className="text-right font-semibold">Totals</TableCell>
                                    <TableCell className="font-semibold">{totalPlanned}</TableCell>
                                    <TableCell className="font-semibold">{totalPicked}</TableCell>
                                    <TableCell className="font-semibold">{totalPlanned - totalPicked}</TableCell>
                                    <TableCell />
                                </TableRow>
                            </TableFooter>
                        </Table>
                    </CardContent>
                </Card>
            </div>

            <div className="lg:w-1/3 lg:max-w-sm flex-shrink-0 space-y-6">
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
                     <CardHeader><CardTitle>Source Warehouse</CardTitle></CardHeader>
                     <CardContent className="text-sm space-y-1">
                        <p className="font-semibold">{header.source_warehouse?.wh_name || header.source_wh_code}</p>
                        <p className="text-gray-500">Branch: {header.source_warehouse?.mdm_branch?.branch_name || 'N/A'}</p>
                     </CardContent>
                </Card>

                 {header.destination_wh_code && (
                     <Card>
                        <CardHeader><CardTitle>Destination Warehouse</CardTitle></CardHeader>
                         <CardContent className="text-sm space-y-1">
                            <p className="font-semibold">{header.destination_warehouse?.wh_name || header.destination_wh_code}</p>
                            <p className="text-gray-500">Branch: {header.destination_warehouse?.mdm_branch?.branch_name || 'N/A'}</p>
                         </CardContent>
                    </Card>
                 )}
            </div>
        </div>

        <div className="sticky bottom-0 -mx-8 -mb-8">
            <div className="bg-white/80 dark:bg-gray-950/80 backdrop-blur-sm p-4 border-t dark:border-gray-800 flex justify-end items-center gap-2">
                 {renderActionButtons()}
            </div>
        </div>
        
        {detailLine && (
            <IssueDetailDialog 
                line={detailLine}
                isOpen={!!detailLine}
                onClose={() => setDetailLine(null)}
            />
        )}

        {systemDetailLine && (
            <SystemReservedDetailDialog
                line={systemDetailLine}
                isOpen={!!systemDetailLine}
                onClose={() => setSystemDetailLine(null)}
            />
        )}
    </div>
  );
};

export default GoodsIssueDetailView;