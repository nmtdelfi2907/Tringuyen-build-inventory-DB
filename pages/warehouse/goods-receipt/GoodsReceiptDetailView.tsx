import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FullGoodsReceipt, GoodsReceiptStatus, GoodsReceiptLineWithDetails } from '../../../lib/supabase/goodsReceipt';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell, TableFooter } from '../../../components/ui/table';
import { Badge } from '../../../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { ArrowLeft, Edit, ThumbsUp, Ban, Eye, Info } from 'lucide-react';
import { format } from 'date-fns';

interface DetailViewProps {
  receipt: FullGoodsReceipt;
  onStatusChange: (newStatus: GoodsReceiptStatus) => void;
}

const TransactionDetailDialog: React.FC<{ line: GoodsReceiptLineWithDetails, isOpen: boolean, onClose: () => void }> = ({ line, isOpen, onClose }) => {
    if (!isOpen) return null;
    const details = line.trx_goods_receipt_transactional_details || [];
    const trackingType = line.mdm_model_goods?.tracking_type;

    const renderContent = () => {
        if (details.length === 0) {
            return <p className="text-center text-gray-500 py-4">No transactional details recorded for this line.</p>;
        }

        if (trackingType === 'Serial') {
            return (
                <Table>
                    <TableHeader><TableRow><TableHead>Serial Number</TableHead><TableHead>Location</TableHead><TableHead>User</TableHead><TableHead>Timestamp</TableHead></TableRow></TableHeader>
                    <TableBody>
                        {details.map(d => (
                            <TableRow key={d.id}>
                                <TableCell>{d.serial_number}</TableCell>
                                <TableCell>{d.location_code || 'N/A'}</TableCell>
                                <TableCell>{d.user_id || 'N/A'}</TableCell>
                                <TableCell>{format(new Date(d.time_stamp), 'P p')}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            );
        }
        
        if (trackingType === 'Lot') {
            return (
                <Table>
                    <TableHeader><TableRow><TableHead>Lot No.</TableHead><TableHead>Qty Received</TableHead><TableHead>Location</TableHead><TableHead>User</TableHead><TableHead>Timestamp</TableHead></TableRow></TableHeader>
                    <TableBody>
                        {details.map(d => (
                            <TableRow key={d.id}>
                                <TableCell>{d.lot_no}</TableCell>
                                <TableCell>{d.qty_received}</TableCell>
                                <TableCell>{d.location_code || 'N/A'}</TableCell>
                                <TableCell>{d.user_id || 'N/A'}</TableCell>
                                <TableCell>{format(new Date(d.time_stamp), 'P p')}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            );
        }

        // For 'None' tracking type
        return (
            <Table>
                <TableHeader><TableRow><TableHead>Qty Received</TableHead><TableHead>Location</TableHead><TableHead>User</TableHead><TableHead>Timestamp</TableHead></TableRow></TableHeader>
                <TableBody>
                    {details.map(d => (
                        <TableRow key={d.id}>
                            <TableCell>{d.qty_received}</TableCell>
                            <TableCell>{d.location_code || 'N/A'}</TableCell>
                            <TableCell>{d.user_id || 'N/A'}</TableCell>
                            <TableCell>{format(new Date(d.time_stamp), 'P p')}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        );
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Transactional Details for: {line.mdm_model_goods?.model_name || line.model_code}</DialogTitle>
                </DialogHeader>
                <div className="py-4 max-h-[60vh] overflow-y-auto">{renderContent()}</div>
            </DialogContent>
        </Dialog>
    );
};


const GoodsReceiptDetailView: React.FC<DetailViewProps> = ({ receipt, onStatusChange }) => {
  const navigate = useNavigate();
  const { header, lines, history } = receipt;

  const [detailLine, setDetailLine] = useState<GoodsReceiptLineWithDetails | null>(null);

  const getStatusBadgeVariant = (status: GoodsReceiptStatus): 'default' | 'success' | 'destructive' | 'info' | 'warning' | 'outline' => {
    switch (status) {
        case 'Draft': return 'outline';
        case 'Created': return 'warning';
        case 'Receiving': return 'info';
        case 'Received': return 'info';
        case 'Completed': return 'success';
        case 'Cancelled': return 'destructive';
        default: return 'default';
    }
  };
  
  const totalPlanned = lines.reduce((sum, line) => sum + (line.qty_planned || 0), 0);
  const totalReceived = lines.reduce((sum, line) => sum + (line.qty_received || 0), 0);
  
  const renderActionButtons = () => {
    switch (header.status) {
        case 'Received':
            return (
                <>
                    <Button variant="success" onClick={() => onStatusChange('Completed')}>
                        <ThumbsUp className="mr-2 h-4 w-4"/> Approve
                    </Button>
                    <Button variant="destructive" onClick={() => onStatusChange('Cancelled')}>
                        <Ban className="mr-2 h-4 w-4"/> Cancel
                    </Button>
                </>
            );
        case 'Draft':
            return <Button variant="outline" onClick={() => navigate(`/dashboard/warehouse/goods-receipt/${header.id}`)}><Edit className="mr-2 h-4 w-4"/> Edit</Button>;
        default:
            return null; // No actions for other states on web
    }
  }

  return (
    <div className="space-y-6">
        <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate('/dashboard/warehouse/goods-receipt')}>
                <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
                <h1 className="text-2xl font-bold">Goods Receipt</h1>
                <p className="text-sm text-gray-500">Details of incoming shipment transaction.</p>
            </div>
        </div>
      
        <div className="flex flex-col lg:flex-row gap-6">
            {/* Main Content Column */}
            <div className="flex-grow space-y-6">
                 <Card>
                    <CardHeader>
                        <CardTitle>Header Information</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6 text-sm">
                            <div><span className="font-medium text-gray-500 block">GR.No</span><span className="font-semibold">{header.receipt_no}</span></div>
                            <div><span className="font-medium text-gray-500 block">Status</span><Badge variant={getStatusBadgeVariant(header.status)}>{header.status}</Badge></div>
                            <div><span className="font-medium text-gray-500 block">Type</span><span className="font-semibold">{header.receipt_type}</span></div>
                            <div><span className="font-medium text-gray-500 block">Reference</span><span className="font-semibold">{header.ref_no || 'N/A'}</span></div>
                            <div><span className="font-medium text-gray-500 block">Warehouse</span><span className="font-semibold">{header.destination_warehouse?.wh_name || header.wh_code}</span></div>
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
                    <CardHeader>
                        <CardTitle>Line Items ({lines.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Line</TableHead>
                                    <TableHead>Model (SKU)</TableHead>
                                    <TableHead>Tracking</TableHead>
                                    <TableHead>UoM</TableHead>
                                    <TableHead>Qty Planned</TableHead>
                                    <TableHead>Qty Received</TableHead>
                                    <TableHead>Difference</TableHead>
                                    <TableHead>Details</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {lines.map(line => (
                                    <TableRow key={line.id}>
                                        <TableCell>{line.line_no}</TableCell>
                                        <TableCell>
                                            <div className="font-medium">{line.mdm_model_goods?.model_name || line.model_code}</div>
                                            <div className="text-xs text-gray-500">{line.model_code}</div>
                                        </TableCell>
                                        <TableCell>{line.mdm_model_goods?.tracking_type || 'N/A'}</TableCell>
                                        <TableCell>{line.uom_code}</TableCell>
                                        <TableCell>{line.qty_planned}</TableCell>
                                        <TableCell>{line.qty_received}</TableCell>
                                        <TableCell>{line.qty_planned - line.qty_received}</TableCell>
                                        <TableCell>
                                          {(header.status === 'Received' || header.status === 'Completed' || header.status === 'Receiving') && line.qty_received > 0 && (
                                            <Button variant="ghost" size="icon" onClick={() => setDetailLine(line)}>
                                                <Eye className="h-4 w-4" />
                                            </Button>
                                          )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                            <TableFooter>
                                <TableRow>
                                    <TableCell colSpan={4} className="text-right font-semibold">Totals</TableCell>
                                    <TableCell className="font-semibold">{totalPlanned}</TableCell>
                                    <TableCell className="font-semibold">{totalReceived}</TableCell>
                                    <TableCell className="font-semibold">{totalPlanned - totalReceived}</TableCell>
                                    <TableCell />
                                </TableRow>
                            </TableFooter>
                        </Table>
                    </CardContent>
                </Card>
            </div>

            {/* Side Widgets Column */}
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
                     <CardHeader><CardTitle>Destination Warehouse</CardTitle></CardHeader>
                     <CardContent className="text-sm space-y-1">
                        <p className="font-semibold">{header.destination_warehouse?.wh_name || header.wh_code}</p>
                        <p className="text-gray-500">Branch: {header.destination_warehouse?.mdm_branch?.branch_name || 'N/A'}</p>
                     </CardContent>
                </Card>

                 {header.source_wh_code && (
                     <Card>
                        <CardHeader><CardTitle>Source Warehouse</CardTitle></CardHeader>
                         <CardContent className="text-sm space-y-1">
                            <p className="font-semibold">{header.source_warehouse?.wh_name || header.source_wh_code}</p>
                            <p className="text-gray-500">Branch: {header.source_warehouse?.mdm_branch?.branch_name || 'N/A'}</p>
                         </CardContent>
                    </Card>
                 )}
            </div>
        </div>

        {/* Sticky Action Footer */}
        <div className="sticky bottom-0 -mx-8 -mb-8">
            <div className="bg-white/80 dark:bg-gray-950/80 backdrop-blur-sm p-4 border-t dark:border-gray-800 flex justify-end items-center gap-2">
                 {renderActionButtons()}
            </div>
        </div>
        
        {detailLine && (
            <TransactionDetailDialog 
                line={detailLine}
                isOpen={!!detailLine}
                onClose={() => setDetailLine(null)}
            />
        )}
    </div>
  );
};

export default GoodsReceiptDetailView;