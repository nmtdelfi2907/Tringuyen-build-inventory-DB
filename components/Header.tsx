import React from 'react';
import { Bell } from 'lucide-react';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';


const Header: React.FC = () => {
    return (
        <header className="flex h-16 items-center justify-end shrink-0 border-b bg-white dark:bg-gray-900 px-4 sm:px-6 md:px-8">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" className="rounded-full" aria-label="Toggle notifications">
                    <Bell className="h-5 w-5" />
                    <span className="sr-only">Notifications</span>
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <div className="flex items-center gap-3 cursor-pointer">
                            <Avatar>
                                <AvatarImage src="/placeholder-user.jpg" alt="Anna Adams" />
                                <AvatarFallback>AA</AvatarFallback>
                            </Avatar>
                            <div className="text-sm text-left">
                                <div className="font-semibold text-gray-900 dark:text-white">Anna Adams</div>
                                <div className="text-xs text-gray-500 dark:text-gray-400">Founder</div>
                            </div>
                        </div>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>My Account</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>Settings</DropdownMenuItem>
                        <DropdownMenuItem>Support</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>Logout</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </header>
    );
};

export default Header;
