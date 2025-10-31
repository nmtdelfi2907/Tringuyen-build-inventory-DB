import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
    DetailedOnhandRecord, 
    OnhandHistoryRecord, 
    getOnhandDetailsByWarehouse,
    getOnhandHistoryByWarehouse
} from '../../lib/supabase/onhand';
import { getModelByCode, ModelGoodsWithDetails } from '../../lib/supabase/modelGoods';
import { getWarehouses } from '../../lib/supabase/warehouse';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../components/ui/table';
import { Skeleton } from '../../components/ui/skeleton';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { Badge } from '../../components/ui/badge';
import { format } from 'date-fns';

const ITEMS_PER_PAGE = 10;

const OnhandDetailPage: React.FC = () => {
    const { model_code, wh_code } = useParams<{ model_code: string, wh_code: string }>();
    const navigate = useNavigate();
    const { showToast } = useToast();

    const [details, setDetails] = useState<DetailedOnhandRecord[]>([]);
    const [history, setHistory] = useState<OnhandHistoryRecord[]>([]);
    const [modelInfo, setModelInfo] = useState<ModelGoodsWithDetails | null>(null);
    const [warehouseName, setWarehouseName] = useState<string>('');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [detailsPage, setDetailsPage] = useState(1);
    const [historyPage, setHistoryPage] = useState(1);

    const fetchData = useCallback(async () => {
        if (!model_code || !wh_code) {
            navigate('/dashboard/warehouse/onhand');
            return;
        }
        try {
            setIsLoading(true);
            setError(null);
            const [detailsData, historyData, modelData, allWarehouses] = await Promise.all([
                getOnhandDetailsByWarehouse(model_code, wh_code),
                getOnhandHistoryByWarehouse(model_code, wh_code),
                getModelByCode(model_code),
                getWarehouses()
            ]);
            setDetails(detailsData);
            setHistory(historyData);
            setModelInfo(modelData);
            
            const currentWarehouse = allWarehouses.find(w => w.wh_code === wh_code);
            setWarehouseName(currentWarehouse?.wh_name || '');

        } catch (err: unknown) {
            const errorMessage = err instanceof Error ? err.message : "Failed to fetch on-hand details.";
            setError(errorMessage);
            showToast(errorMessage, 'error');
        } finally {
            setIsLoading(false);
        }
    }, [model_code, wh_code, navigate, showToast]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const stats = useMemo(() => {
        const onhand = details.reduce((sum, item) => sum + item.qty_onhand, 0);
        const reserved = details.reduce((sum, item) => sum + item.qty_reserved, 0);
        return {
            totalOnhand: onhand,
            totalReserved: reserved,
            totalAvailable: onhand - reserved,
        };
    }, [details]);
    
    const paginatedDetails = useMemo(() => details.slice((detailsPage - 1) * ITEMS_PER_PAGE, detailsPage * ITEMS_PER_PAGE), [details, detailsPage]);
    const totalDetailsPages = Math.ceil(details.length / ITEMS_PER_PAGE) || 1;
    
    const paginatedHistory = useMemo(() => history.slice((historyPage - 1) * ITEMS_PER_PAGE, historyPage * ITEMS_PER_PAGE), [history, historyPage]);
    const totalHistoryPages = Math.ceil(history.length / ITEMS_PER_PAGE) || 1;
    
    const getStatusBadgeVariant = (status: string) => {
        if (status === 'Available') return 'success';
        if (status.includes('Reserved')) return 'default';
        return 'outline';
    }


    if (isLoading) return (
        <div className="space-y-6 p-8">
            <Skeleton className="h-8 w-1/4" />
            <div className="grid gap-4 md:grid-cols-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
            </div>
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-64 w-full" />
        </div>
    );

    if (error) return <div className="text-center text-red-500 p-8">{error}</div>;

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" onClick={() => navigate('/dashboard/warehouse/onhand')}><ArrowLeft className="h-4 w-4" /></Button>
                <div>
                    <h1 className="text-2xl font-bold">Onhand Details</h1>
                    <p className="text-sm text-gray-500">{model_code} at {wh_code}</p>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardContent className="p-6 flex items-center justify-between h-24">
                        <div className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Onhand</div>
                        <div className="text-4xl font-bold">{stats.totalOnhand}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-6 flex items-center justify-between h-24">
                        <div className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Reserved</div>
                        <div className="text-4xl font-bold text-orange-600">{stats.totalReserved}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-6 flex items-center justify-between h-24">
                        <div className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Available</div>
                        <div className="text-4xl font-bold text-green-600">{stats.totalAvailable}</div>
                    </CardContent>
                </Card>
            </div>
            
            {modelInfo && (
                <Card>
                    <CardHeader><CardTitle>Model Information</CardTitle></CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                            <div><span className="font-medium text-gray-500 block">Model Name</span><span className="font-semibold">{modelInfo.model_name}</span></div>
                            <div><span className="font-medium text-gray-500 block">Model Code (SKU)</span><span className="font-semibold">{modelInfo.model_code}</span></div>
                            <div><span className="font-medium text-gray-500 block">Tracking Type</span><span className="font-semibold">{modelInfo.tracking_type}</span></div>
                            <div><span className="font-medium text-gray-500 block">Warehouse Name</span><span className="font-semibold">{warehouseName || wh_code}</span></div>
                            <div><span className="font-medium text-gray-500 block">Warehouse Code</span><span className="font-semibold">{wh_code}</span></div>
                            <div><span className="font-medium text-gray-500 block">Goods Type</span><span className="font-semibold">{modelInfo.mdm_goods_type?.goods_type_name || 'N/A'}</span></div>
                        </div>
                    </CardContent>
                </Card>
            )}

            <div className="space-y-2">
                <Tabs defaultValue="details">
                    <TabsList>
                        <TabsTrigger value="details">List Serial/Lot</TabsTrigger>
                        <TabsTrigger value="history">History</TabsTrigger>
                    </TabsList>

                    <TabsContent value="details" className="space-y-2">
                        <CardDescription>
                            Breakdown of stock across all locations in this warehouse.
                        </CardDescription>
                        <Card>
                            <CardContent className="p-0">
                                {details.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Location</TableHead>
                                                <TableHead>Serial/Lot No.</TableHead>
                                                <TableHead>Type</TableHead>
                                                <TableHead>Onhand</TableHead>
                                                <TableHead>Reserved</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>Expiry</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {paginatedDetails.map((d, i) => (
                                                <TableRow key={`${d.tracking_code}-${i}`}>
                                                    <TableCell className="font-medium">{d.loc_code}</TableCell>
                                                    <TableCell>{d.tracking_code === 'N/A' ? 'N/A' : d.tracking_code}</TableCell>
                                                    <TableCell>{d.tracking_type}</TableCell>
                                                    <TableCell>{d.qty_onhand}</TableCell>
                                                    <TableCell>{d.qty_reserved}</TableCell>
                                                    <TableCell><Badge variant={getStatusBadgeVariant(d.reservation_status)}>{d.reservation_status}</Badge></TableCell>
                                                    <TableCell>{d.expiry_date ? format(new Date(d.expiry_date), 'yyyy-MM-dd') : 'N/A'}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <p className="text-center text-gray-500 p-6">No onhand stock found for this item in this warehouse.</p>
                                )}
                            </CardContent>
                            {details.length > 0 && (
                                <CardFooter className="flex items-center justify-between px-6 py-4 border-t">
                                    <div className="text-sm text-gray-500">
                                        Showing page <strong>{detailsPage}</strong> of <strong>{totalDetailsPages}</strong>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button variant="outline" size="sm" onClick={() => setDetailsPage(p => Math.max(p - 1, 1))} disabled={detailsPage === 1}>Previous</Button>
                                        <Button variant="outline" size="sm" onClick={() => setDetailsPage(p => Math.min(p + 1, totalDetailsPages))} disabled={detailsPage === totalDetailsPages}>Next</Button>
                                    </div>
                                </CardFooter>
                            )}
                        </Card>
                    </TabsContent>

                    <TabsContent value="history" className="space-y-2">
                        <CardDescription>
                           Chronological log of all quantity changes for this item in this warehouse.
                        </CardDescription>
                        <Card>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader><TableRow><TableHead>Timestamp</TableHead><TableHead>Reference No.</TableHead><TableHead>Type</TableHead><TableHead>Qty Change</TableHead><TableHead>Location</TableHead><TableHead>User</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {paginatedHistory.length > 0 ? paginatedHistory.map((h) => (
                                            <TableRow key={`${h.ref_no}-${h.location || 'N/A'}`}>
                                                <TableCell>{format(new Date(h.posted_at), 'yyyy-MM-dd HH:mm:ss')}</TableCell>
                                                <TableCell className="font-medium">{h.ref_no}</TableCell>
                                                <TableCell><Badge variant="outline">{h.trans_type}</Badge></TableCell>
                                                <TableCell className={h.qty_change > 0 ? 'text-green-600' : 'text-red-600'}>{h.qty_change > 0 ? `+${h.qty_change}` : h.qty_change}</TableCell>
                                                <TableCell>{h.location || 'N/A'}</TableCell>
                                                <TableCell>{h.user_id || 'System'}</TableCell>
                                            </TableRow>
                                        )) : <TableRow><TableCell colSpan={6} className="text-center h-24">No transaction history found.</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </CardContent>
                            {history.length > 0 && (
                                <CardFooter className="flex items-center justify-between px-6 py-4 border-t">
                                    <div className="text-sm text-gray-500">
                                        Showing page <strong>{historyPage}</strong> of <strong>{totalHistoryPages}</strong>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button variant="outline" size="sm" onClick={() => setHistoryPage(p => Math.max(p - 1, 1))} disabled={historyPage === 1}>Previous</Button>
                                        <Button variant="outline" size="sm" onClick={() => setHistoryPage(p => Math.min(p + 1, totalHistoryPages))} disabled={historyPage === totalHistoryPages}>Next</Button>
                                    </div>
                                </CardFooter>
                            )}
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
};

export default OnhandDetailPage;