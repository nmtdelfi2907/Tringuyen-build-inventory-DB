import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FullGoodsTransfer, GoodsTransferStatus } from '../../../lib/supabase/goodsTransfer';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell, TableFooter } from '../../../components/ui/table';
import { Badge } from '../../../components/ui/badge';
import { ArrowLeft, Edit, Ban, ThumbsUp, GitCommit, AlertTriangle, FileText } from 'lucide-react';
import { format } from 'date-fns';

interface DetailViewProps {
  transfer: FullGoodsTransfer;
  onStatusChange: (newStatus: GoodsTransferStatus) => void;
}

const GoodsTransferDetailView: React.FC<DetailViewProps> = ({ transfer, onStatusChange }) => {
  const navigate = useNavigate();
  const { header, lines, history, associated_gis, associated_grs } = transfer;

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
  
  const totalPlanned = lines.reduce((sum, line) => sum + (line.qty_planned || 0), 0);
  const totalTransferred = lines.reduce((sum, line) => sum + (line.qty_transferred || 0), 0);
  const totalReceived = lines.reduce((sum, line) => sum + (line.qty_received || 0), 0);
  
  const renderActionButtons = () => {
    switch (header.status) {
        case 'Draft':
            return <Button variant="outline" onClick={() => navigate(`/dashboard/warehouse/goods-transfer/${header.id}`)}><Edit className="mr-2 h-4 w-4"/> Edit</Button>;
        case 'Created':
            return <Button variant="destructive" onClick={() => onStatusChange('Cancelled')}><Ban className="mr-2 h-4 w-4"/> Cancel</Button>;
        case 'Awaiting Resolution':
            return (
                <div className="flex items-center gap-2">
                     <Button variant="destructive" onClick={() => onStatusChange('Cancelled')}><Ban className="mr-2 h-4 w-4"/> Cancel</Button>
                    <Button variant="system" onClick={() => onStatusChange('Created')}><GitCommit className="mr-2 h-4 w-4"/> Auto Generate</Button>
                    <Button variant="success" onClick={() => onStatusChange('Completed')}><ThumbsUp className="mr-2 h-4 w-4"/> Complete</Button>
                </div>
            );
        default:
            return null;
    }
  }

  return (
    <div className="space-y-6">
        <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate('/dashboard/warehouse/goods-transfer')}>
                <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
                <h1 className="text-2xl font-bold">Goods Transfer</h1>
                <p className="text-sm text-gray-500">Details of inter-warehouse stock movement.</p>
            </div>
        </div>
      
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
                 <Card>
                    <CardHeader>
                        <div className="flex flex-row justify-between items-center">
                            <CardTitle>Header Information</CardTitle>
                            <div className="flex items-center gap-2 flex-shrink-0">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => navigate(`/dashboard/warehouse/goods-issue?searchTerm=${header.gt_no}`)}
                                    className={
                                        associated_gis.length > 0
                                        ? "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-300 dark:hover:bg-sky-900"
                                        : ""
                                    }
                                >
                                    <FileText className="mr-2 h-4 w-4" />
                                    View GI
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => navigate(`/dashboard/warehouse/goods-receipt?searchTerm=${header.gt_no}`)}
                                    className={
                                        associated_grs.length > 0
                                        ? "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-300 dark:hover:bg-sky-900"
                                        : ""
                                    }
                                >
                                    <FileText className="mr-2 h-4 w-4" />
                                    View GR
                                </Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-6 text-sm">
                            <div><span className="font-medium text-gray-500 block">GT.No</span><span className="font-semibold">{header.gt_no}</span></div>
                            <div><span className="font-medium text-gray-500 block">Status</span><Badge variant={getStatusBadgeVariant(header.status)}>{header.status}</Badge></div>
                            <div><span className="font-medium text-gray-500 block">Type</span><span className="font-semibold">{header.transfer_type}</span></div>
                            <div><span className="font-medium text-gray-500 block">Created By</span><span className="font-semibold">{header.created_by}</span></div>
                            <div><span className="font-medium text-gray-500 block">Created At</span><span className="font-semibold">{format(new Date(header.created_at), 'P p')}</span></div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Line Items ({lines.length})</CardTitle></CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>#</TableHead>
                                    <TableHead>Model (SKU)</TableHead>
                                    <TableHead>Tracking type</TableHead>
                                    <TableHead>Qty Planned</TableHead>
                                    <TableHead>Qty Transferred</TableHead>
                                    <TableHead>Qty Received</TableHead>
                                    <TableHead>Difference</TableHead>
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
                                        <TableCell>{line.qty_planned}</TableCell>
                                        <TableCell>{line.qty_transferred}</TableCell>
                                        <TableCell>{line.qty_received}</TableCell>
                                        <TableCell className={line.qty_planned - line.qty_received !== 0 ? 'text-red-500 font-bold' : ''}>{line.qty_planned - line.qty_received}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                             <TableFooter>
                                <TableRow>
                                    <TableCell colSpan={3} className="text-right font-semibold">Totals</TableCell>
                                    <TableCell className="font-semibold">{totalPlanned}</TableCell>
                                    <TableCell className="font-semibold">{totalTransferred}</TableCell>
                                    <TableCell className="font-semibold">{totalReceived}</TableCell>
                                    <TableCell className={`font-bold ${totalPlanned - totalReceived !== 0 ? 'text-red-500' : ''}`}>{totalPlanned - totalReceived}</TableCell>
                                </TableRow>
                            </TableFooter>
                        </Table>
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
                     <CardHeader><CardTitle>Source Warehouse</CardTitle></CardHeader>
                     <CardContent className="text-sm space-y-1">
                        <p className="font-semibold">{header.source_warehouse?.wh_name || header.source_wh_code}</p>
                        <p className="text-gray-500">Branch: {header.source_warehouse?.mdm_branch?.branch_name || 'N/A'}</p>
                     </CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle>Destination Warehouse</CardTitle></CardHeader>
                    <CardContent className="text-sm space-y-1">
                        <p className="font-semibold">{header.destination_warehouse?.wh_name || header.destination_wh_code}</p>
                        <p className="text-gray-500">Branch: {header.destination_warehouse?.mdm_branch?.branch_name || 'N/A'}</p>
                    </CardContent>
                </Card>
            </div>
        </div>

        <div className="sticky bottom-0 -mx-8 -mb-8">
            <div className="bg-white/80 dark:bg-gray-950/80 backdrop-blur-sm p-4 border-t dark:border-gray-800 flex justify-end items-center gap-2">
                 {renderActionButtons()}
            </div>
        </div>
    </div>
  );
};

export default GoodsTransferDetailView;