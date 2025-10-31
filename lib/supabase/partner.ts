import { supabase } from './client';

export type PartnerStatus = 'Active' | 'Inactive';
export type PartnerType = 'Supplier' | 'Customer' | '3PL' | 'Internal';

export interface Partner {
  partner_code: string;
  partner_name: string;
  partner_type: PartnerType;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  status: PartnerStatus;
  created_by: string;
  created_at: string;
}

export type PartnerInsert = Omit<Partner, 'created_at'>;
export type PartnerUpdate = Omit<Partner, 'partner_code' | 'created_by' | 'created_at'>;

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getPartners = async (): Promise<Partner[]> => {
  const { data, error } = await supabase
    .from('mdm_partner')
    .select('*')
    .order('partner_code', { ascending: true });

  if (error) handleSupabaseError(error, 'fetching partners');
  return data || [];
};

export const addPartner = async (partner: PartnerInsert): Promise<Partner> => {
    const { data, error } = await supabase
        .from('mdm_partner')
        .upsert(partner)
        .select()
        .single();
    
    if (error) {
        handleSupabaseError(error, 'upserting partner');
    }
    if (!data) throw new Error("Failed to upsert partner.");
    return data;
};

export const updatePartner = async (partner_code: string, partner: PartnerUpdate): Promise<Partner> => {
    const { data, error } = await supabase
        .from('mdm_partner')
        .update(partner)
        .eq('partner_code', partner_code)
        .select()
        .single();

    if (error) handleSupabaseError(error, 'updating partner');
    if (!data) throw new Error("Partner not found or you may not have permission to modify it.");
    
    return data;
};