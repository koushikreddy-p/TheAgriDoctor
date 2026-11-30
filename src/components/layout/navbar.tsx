"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, User as UserIcon, Loader2, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { NotificationsBell } from "./notifications-bell";
import { Brand } from "./brand";
import Link from "next/link";

export function Navbar({
  profile,
}: {
  profile: { name: string; email: string; initials: string };
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-20 h-14 md:h-16 bg-slate-50/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between md:justify-end">
      <Brand className="md:hidden" />

      <div className="flex items-center gap-1 sm:gap-2">
        <NotificationsBell />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-10 w-10 p-0 rounded-full" aria-label="Account menu">
              <span className="w-8 h-8 rounded-full bg-emerald-900 text-amber-300 flex items-center justify-center text-xs font-bold uppercase">
                {profile.initials || <UserIcon className="w-4 h-4" />}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none truncate">{profile.name}</p>
                <p className="text-xs leading-none text-muted-foreground truncate">{profile.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <Link href="/profile">
              <DropdownMenuItem className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" />
                <span>Profile &amp; settings</span>
              </DropdownMenuItem>
            </Link>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={signOut}
              disabled={signingOut}
              className="text-red-700 focus:text-red-700 focus:bg-red-50 cursor-pointer"
            >
              {signingOut ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
