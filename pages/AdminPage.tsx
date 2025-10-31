import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import { Database, ChevronRight, Zap } from 'lucide-react';

interface AdminCardProps {
  title: string;
  description: string;
  icon: React.ElementType;
  path: string;
}

const AdminCard: React.FC<AdminCardProps> = ({ title, description, icon: Icon, path }) => {
  const navigate = useNavigate();
  return (
    <Card 
      className="hover:shadow-lg transition-shadow cursor-pointer group" 
      onClick={() => navigate(path)}
    >
      <CardHeader>
        <div className="flex justify-between items-start">
            <div className="space-y-1.5">
                <CardTitle className="flex items-center gap-2">
                    <Icon className="h-6 w-6 text-indigo-500" />
                    {title}
                </CardTitle>
                <CardDescription>{description}</CardDescription>
            </div>
            <ChevronRight className="h-5 w-5 text-gray-400 group-hover:translate-x-1 transition-transform" />
        </div>
      </CardHeader>
    </Card>
  );
};


const AdminPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Center</h1>
        <p className="text-sm text-gray-500">
          Access system administration tools and utilities.
        </p>
      </div>
      <div className="grid grid-cols-1 md:max-w-lg gap-6">
        <AdminCard 
          title="Database Schema"
          description="View the complete database schema documentation for all tables and relationships."
          icon={Database}
          path="/dashboard/admin/database-schema"
        />
         <AdminCard 
          title="Data Seeder & Scenarios"
          description="Run scenarios to add sample data for testing and demos. Development use only."
          icon={Zap}
          path="/dashboard/admin/data-seeder"
        />
      </div>
    </div>
  );
};

export default AdminPage;