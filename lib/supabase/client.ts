import { createClient } from '@supabase/supabase-js'

// Thông tin kết nối đã được cập nhật theo project Supabase của bạn.
const supabaseUrl = 'https://swcccrajwaoomlepeava.supabase.co'
export const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN3Y2NjcmFqd2Fvb21sZXBlYXZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjEyODAyMTgsImV4cCI6MjA3Njg1NjIxOH0.T0mSOkuG_cSp5SR-BWKgMvPpg91iwb5FdHhe8tUx-cQ'

// Trong một ứng dụng thực tế, các giá trị này nên được lấy từ biến môi trường.
// Đảm bảo rằng Row Level Security (RLS) đã được bật trong project Supabase của bạn.
export const supabase = createClient(supabaseUrl, supabaseAnonKey)