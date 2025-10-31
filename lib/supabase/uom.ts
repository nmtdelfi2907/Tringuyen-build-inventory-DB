import { supabase } from './client';

export type UomType = 'Piece' | 'Weight' | 'Volume' | 'Length' | 'Area' | 'Time';
export type UomRole = 'Base' | 'Alt';
export type UomStatus = 'Active' | 'Inactive';

export interface Uom {
  uom_code: string;
  uom_name: string;
  uom_type: UomType;
  uom_role: UomRole;
  base_uom_code?: string | null;
  conversion_factor?: number | null;
  status: UomStatus;
  created_by: string;
  created_at: string;
}

export type UomInsert = Omit<Uom, 'created_at'>;
export type UomUpdate = Omit<Uom, 'uom_code' | 'created_by' | 'created_at'>;

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getUoms = async (): Promise<Uom[]> => {
  const { data, error } = await supabase
    .from('uom_unit_of_measure')
    .select('*')
    .order('uom_code', { ascending: true });

  if (error) handleSupabaseError(error, 'fetching UoMs');
  return data || [];
};

export const addUom = async (uom: UomInsert): Promise<Uom> => {
    const { data, error } = await supabase
        .from('uom_unit_of_measure')
        .upsert(uom)
        .select()
        .single();
    
    if (error) {
        handleSupabaseError(error, 'upserting UoM');
    }
    if (!data) throw new Error("Failed to upsert UoM.");
    return data;
};


export const updateUom = async (uom_code: string, uom: UomUpdate): Promise<Uom> => {
    const { data, error } = await supabase
        .from('uom_unit_of_measure')
        .update(uom)
        .eq('uom_code', uom_code)
        .select()
        .single();

    if (error) handleSupabaseError(error, 'updating UoM');
    if (!data) throw new Error("UoM not found or you may not have permission to modify it.");
    
    return data;
};