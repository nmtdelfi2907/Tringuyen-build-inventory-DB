
import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
    LayoutDashboard, BarChart, Warehouse, Box, ClipboardCheck, ArrowDownToLine, 
    ArrowUpFromLine, Truck, ArrowRightToLine, Package, Shapes, PackageSearch, 
    FileText, Settings, Users, Book, Ruler, Building, GitBranch, MapPin, 
    Database, Hexagon, CloudCog, Zap
} from 'lucide-react';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from './ui/accordion';
import { ScrollArea } from './ui/scroll-area';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

interface AccordionItemData {
  value: string;
  label: string;
  icon: React.ElementType;
  basePath: string;
  children: NavItem[];
}

const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboards', icon: LayoutDashboard },
  { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart },
];

const accordionItems: AccordionItemData[] = [
    {
        value: 'warehouse', label: 'Warehouse', icon: Warehouse, basePath: '/dashboard/warehouse',
        children: [
            { href: '/dashboard/warehouse/onhand', label: 'Onhand', icon: Box },
            { href: '/dashboard/warehouse/inventory-count', label: 'Inventory Count', icon: ClipboardCheck },
            { href: '/dashboard/warehouse/goods-receipt', label: 'Goods Receipt', icon: ArrowDownToLine },
            { href: '/dashboard/warehouse/goods-issue', label: 'Goods Issue', icon: ArrowUpFromLine },
            { href: '/dashboard/warehouse/goods-transfer', label: 'Goods Transfer', icon: Truck },
            { href: '/dashboard/warehouse/putaway', label: 'Putaway', icon: ArrowRightToLine },
        ]
    },
    {
        value: 'goods', label: 'Goods', icon: Package, basePath: '/dashboard/goods',
        children: [
            { href: '/dashboard/goods/goods-types', label: 'Goods Type', icon: Shapes },
            { href: '/dashboard/goods/goods-models', label: 'Goods Model', icon: PackageSearch },
        ]
    },
    {
        value: 'master', label: 'Master Data', icon: Book, basePath: '/dashboard/master',
        children: [
            { href: '/dashboard/master/uom', label: 'UoM', icon: Ruler },
            { href: '/dashboard/master/partners', label: 'Partner', icon: Users },
            { href: '/dashboard/master/organizations', label: 'Organization', icon: Building },
            { href: '/dashboard/master/branches', label: 'Branch', icon: GitBranch },
            { href: '/dashboard/master/warehouses', label: 'Warehouse', icon: Warehouse },
            { href: '/dashboard/master/locations', label: 'Location', icon: MapPin },
        ]
    },
    {
        value: 'admin', label: 'Admin', icon: Settings, basePath: '/dashboard/admin',
        children: [
            { href: '/dashboard/admin', label: 'Admin Center', icon: Settings },
            { href: '/dashboard/admin/database-schema', label: 'Database Schema', icon: Database },
            { href: '/dashboard/admin/data-seeder', label: 'Data Seeder', icon: Zap },
        ]
    }
];

const bottomNavItems: NavItem[] = [
    { href: '/dashboard/reports', label: 'Reports', icon: FileText },
    { href: '/dashboard/authentication', label: 'Authentication', icon: Users },
    { href: '/dashboard/integration-proxy', label: 'Integration Proxy', icon: CloudCog },
];

const Sidebar: React.FC = () => {
    const location = useLocation();

    const activeLinkClasses = "bg-gray-700 text-white";
    const inactiveLinkClasses = "text-gray-300 hover:bg-gray-700 hover:text-white";
    const linkBaseClasses = "flex items-center p-2 text-sm font-medium rounded-lg transition-colors duration-150";

    const isAccordionActive = (basePath: string) => location.pathname.startsWith(basePath);
    
    // Determine default open accordion based on current path
    const defaultAccordionValue = accordionItems.find(item => isAccordionActive(item.basePath))?.value;

    return (
        <div className="w-64 bg-gray-900 text-white flex flex-col h-full">
            <div className="flex items-center justify-center h-16 border-b border-gray-700">
                <Hexagon className="h-6 w-6 text-indigo-400" />
                <h1 className="ml-2 text-lg font-semibold">Inventory Xcloud</h1>
            </div>
            <ScrollArea className="flex-1">
                <nav className="flex-1 px-4 py-4 space-y-2">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.label}
                            to={item.href}
                            end={item.href === '/dashboard'}
                            className={({ isActive }) =>
                                `${linkBaseClasses} ${isActive ? activeLinkClasses : inactiveLinkClasses}`
                            }
                        >
                            <item.icon className="h-5 w-5 mr-3" />
                            {item.label}
                        </NavLink>
                    ))}
                    <Accordion type="single" collapsible defaultValue={defaultAccordionValue}>
                        {accordionItems.map((accordion) => (
                             <AccordionItem value={accordion.value} key={accordion.value} className="border-none">
                                <AccordionTrigger className={`${linkBaseClasses} ${isAccordionActive(accordion.basePath) ? 'text-white' : 'text-gray-300 hover:text-white'} justify-between`}>
                                     <div className="flex items-center">
                                         <accordion.icon className="h-5 w-5 mr-3" />
                                         {accordion.label}
                                     </div>
                                </AccordionTrigger>
                                <AccordionContent className="pl-6 pt-1">
                                    <div className="space-y-1">
                                    {accordion.children.map((child) => (
                                        <NavLink
                                            key={child.label}
                                            to={child.href}
                                            end={child.href === '/dashboard/admin'}
                                            className={({ isActive }) =>
                                                `${linkBaseClasses} ${isActive ? activeLinkClasses : inactiveLinkClasses}`
                                            }
                                        >
                                            <child.icon className="h-4 w-4 mr-3" />
                                            {child.label}
                                        </NavLink>
                                    ))}
                                    </div>
                                </AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                    <div className="pt-4 mt-4 space-y-2 border-t border-gray-700">
                      {bottomNavItems.map((item) => (
                          <NavLink
                              key={item.label}
                              to={item.href}
                              className={({ isActive }) =>
                                  `${linkBaseClasses} ${isActive ? activeLinkClasses : inactiveLinkClasses}`
                              }
                          >
                              <item.icon className="h-5 w-5 mr-3" />
                              {item.label}
                          </NavLink>
                      ))}
                    </div>
                </nav>
            </ScrollArea>
        </div>
    );
};

export default Sidebar;