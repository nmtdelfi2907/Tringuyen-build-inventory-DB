import { supabase } from './client';
import { GoodsType } from './goodsType';
import { Uom } from './uom';

export type ModelGoodsStatus = 'Active' | 'Inactive';
export type ModelGoodsTrackingType = 'Serial' | 'Lot' | 'None';

export interface ModelGoods {
  model_code: string;
  model_name: string;
  description?: string | null;
  goods_type_code: string;
  uom_code: string;
  tracking_type: ModelGoodsTrackingType;
  status: ModelGoodsStatus;
  created_by: string;
  created_at: string;
}

export interface ModelGoodsWithDetails extends ModelGoods {
    mdm_goods_type: Pick<GoodsType, 'goods_type_name'> | null;
    uom_unit_of_measure: Pick<Uom, 'uom_name'> | null;
}

export type ModelGoodsInsert = Omit<ModelGoods, 'created_at'>;
export type ModelGoodsUpdate = Omit<ModelGoods, 'model_code' | 'created_by' | 'created_at'>;

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};


export const getModelGoods = async (): Promise<ModelGoodsWithDetails[]> => {
  const { data, error } = await supabase
    .from('mdm_model_goods')
    .select(`
      *,
      mdm_goods_type (goods_type_name),
      uom_unit_of_measure (uom_name)
    `)
    .order('model_code', { ascending: true });

  if (error) {
    handleSupabaseError(error, 'fetching Model Goods');
  }

  return data || [];
};

export const getActiveModelGoods = async (): Promise<ModelGoodsWithDetails[]> => {
  const { data, error } = await supabase
    .from('mdm_model_goods')
    .select(`
      *,
      mdm_goods_type (goods_type_name),
      uom_unit_of_measure (uom_name)
    `)
    .eq('status', 'Active')
    .order('model_code', { ascending: true });

  if (error) {
    handleSupabaseError(error, 'fetching active Model Goods');
  }

  return data || [];
};

export const getModelByCode = async (model_code: string): Promise<ModelGoodsWithDetails | null> => {
    const { data, error } = await supabase
        .from('mdm_model_goods')
        .select(`
            *,
            mdm_goods_type (goods_type_name),
            uom_unit_of_measure (uom_name)
        `)
        .eq('model_code', model_code)
        .single();
    if (error) {
        if (error.code === 'PGRST116') return null; // Not found
        handleSupabaseError(error, `fetching model by code ${model_code}`);
    }
    return data;
}

export const addModelGoods = async (model: ModelGoodsInsert): Promise<ModelGoods> => {
    const { data, error } = await supabase
        .from('mdm_model_goods')
        .upsert(model)
        .select()
        .single();
    
    if (error) {
        handleSupabaseError(error, 'upserting Model Goods');
    }
    if (!data) {
        throw new Error("Failed to upsert the Model Goods.");
    }

    return data;
};

export const updateModelGoods = async (model_code: string, model: ModelGoodsUpdate): Promise<ModelGoods> => {
    const { data, error } = await supabase
        .from('mdm_model_goods')
        .update(model)
        .eq('model_code', model_code)
        .select()
        .single();

    if (error) {
        handleSupabaseError(error, 'updating Model Goods');
    }
    if (!data) {
        throw new Error("Model Goods not found or you may not have permission to modify it.");
    }
    
    return data;
};

export const getModelsWithStock = async (warehouseCode: string): Promise<{model_code: string, model_name: string}[]> => {
    const { data, error } = await supabase
        .rpc('get_models_with_stock', { p_wh_code: warehouseCode });

    if (error) {
        handleSupabaseError(error, 'fetching models with stock');
    }
    return data || [];
};