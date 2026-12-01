'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Waves, 
  Database, 
  Factory, 
  ArrowUpRight, 
  Zap, 
  ChevronRight, 
  ArrowLeft,
  ShieldCheck,
  MapPin,
  Cpu
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const pillars = [
  {
    name: 'Dredge 1',
    description: 'Primary excavation and extraction unit 1.',
    icon: Waves,
    color: 'bg-blue-600',
    href: '/mining/ponds/mpe/dredge-1'
  },
  {
    name: 'Dredge 2',
    description: 'Primary excavation and extraction unit 2.',
    icon: Waves,
    color: 'bg-blue-700',
    href: '/mining/ponds/mpe/dredge-2'
  },
  {
    name: 'Surge Bin',
    description: 'Process buffer and storage management.',
    icon: Database,
    color: 'bg-slate-800',
    href: '/mining/ponds/mpe/surge-bin'
  },
  {
    name: 'Concentrator Plant',
    description: 'Core mineral processing infrastructure.',
    icon: Factory,
    color: 'bg-emerald-700',
    href: '/mining/ponds/mpe/concentrator-plant'
  },
  {
    name: 'Tails Boosters',
    description: 'Tailings disposal and pressure management.',
    icon: ArrowUpRight,
    color: 'bg-orange-600',
    href: '/mining/ponds/mpe/tails-boosters'
  },
  {
    name: 'Cons Boosters',
    description: 'Concentrate transport systems.',
    icon: Zap,
    color: 'bg-amber-600',
    href: '/mining/ponds/mpe/cons-boosters'
  },
  {
    name: 'MPE Dry Mining',
    description: 'Dry mining equipment.',
    icon: Factory,
    color: 'bg-stone-500',
    href: '/mining/ponds/mpe/dry-mining',
    buttonText: 'View Equipment'
  },
  {
    name: 'Common Essential MCC',
    description: 'Common essential motor control center and switchgear.',
    icon: Cpu,
    color: 'bg-indigo-600',
    href: '/mining/ponds/mpe/common-essential-mcc',
    buttonText: 'View Equipment'
  }
];

export default function MPEDashboardPage() {
  return (
    <div className="flex flex-col gap-8 p-4 md:p-8 max-w-7xl mx-auto">
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/mining/ponds">
            <Button variant="ghost" size="icon" className="rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 uppercase">MPE: Mining Pond E</h1>
            <p className="text-muted-foreground font-medium uppercase text-[10px] tracking-[0.2em] mt-1 flex items-center gap-2">
              <MapPin className="h-3 w-3 text-primary" />
              Area Process Pillars
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 px-4 py-2 rounded-lg border border-emerald-100">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Operational Integrity Active</span>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {pillars.map((pillar) => (
          <Card key={pillar.name} className="group hover:shadow-xl transition-all duration-300 border-slate-200">
            <CardHeader className="pb-2 space-y-1">
              <div className={cn("p-2 rounded-lg text-white w-fit shadow-md mb-2", pillar.color)}>
                <pillar.icon className="h-5 w-5" />
              </div>
              <CardTitle className="text-xl font-black text-slate-800 uppercase tracking-tight">{pillar.name}</CardTitle>
              <CardDescription className="text-xs font-medium text-slate-500 leading-relaxed">
                {pillar.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <Link href={pillar.href || '#'}>
                <Button className="w-full bg-slate-900 hover:bg-primary group-hover:shadow-lg transition-all font-bold uppercase text-[10px] tracking-[0.2em]">
                  {pillar.buttonText || 'Drive Rooms'} <ChevronRight className="ml-2 h-3 w-3 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <footer className="mt-12 pt-8 border-t border-dashed border-slate-200 text-center">
        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em]">
          Altek Green Asset Register • MPE Strategic Overview
        </p>
      </footer>
    </div>
  );
}
