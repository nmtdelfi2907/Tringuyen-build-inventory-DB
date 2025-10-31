import { supabase } from './client';

export type GoodsTypeStatus = 'Active' | 'Inactive';

export interface GoodsType {
  goods_type_code: string;
  goods_type_name: string;
  description?: string | null;
  status: GoodsTypeStatus;
  created_by: string;
  created_at: string;
}

export type GoodsTypeInsert = Omit<GoodsType, 'created_at'>;
export type GoodsTypeUpdate = Omit<GoodsType, 'goods_type_code' | 'created_by' | 'created_at'>;

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getGoodsTypes = async (): Promise<GoodsType[]> => {
  const { data, error } = await supabase
    .from('mdm_goods_type')
    .select('*')
    .order('goods_type_code', { ascending: true });

  if (error) handleSupabaseError(error, 'fetching Goods Types');
  return data || [];
};

export const addGoodsType = async (goodsType: GoodsTypeInsert): Promise<GoodsType> => {
    const { data, error } = await supabase
        .from('mdm_goods_type')
        .upsert(goodsType)
        .select()
        .single();
    
    if (error) {
        handleSupabaseError(error, 'upserting Goods Type');
    }
    if (!data) throw new Error("Failed to upsert the Goods Type.");
    return data;
};

export const updateGoodsType = async (goods_type_code: string, goodsType: GoodsTypeUpdate): Promise<GoodsType> => {
    const { data, error } = await supabase
        .from('mdm_goods_type')
        .update(goodsType)
        .eq('goods_type_code', goods_type_code)
        .select()
        .single();

    if (error) handleSupabaseError(error, 'updating Goods Type');
    if (!data) throw new Error("Goods Type not found or you may not have permission to modify it.");
    
    return data;
};