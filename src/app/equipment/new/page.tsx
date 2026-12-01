
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CalendarIcon, Loader2, Sparkles } from 'lucide-react';
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { useFirestore, useCollection, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { doc, collection } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import type { User, Equipment, VSD, User as AppUser } from '@/lib/types';
import backendConfig from '@/docs/backend.json';
import { Combobox } from '@/components/ui/combobox';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { NameplateScanner } from '@/components/equipment/nameplate-scanner';


const formSchema = z.object({
  equipmentId: z.string().min(1, 'Equipment ID is required'),
  equipmentName: z.string().min(1, 'Equipment name is required'),
  plant: z.enum(['Mining', 'Smelter']),
  division: z.enum(["Boosters", "Dredgers", "Pump Stations", "MSP", "Roaster", "Char Plant", "Smelter", "Iron Injection", "Stripping Crane", "Slag plant", "North Screen", "UPS/BTU's", "MPC Dry Mining", "MPE Dry Mining", "Concentrator Plant", "Surge Bin", "Tails Boosters", "Cons Boosters", "Dry Mining", "Common Essential MCC"]).optional(),
  location: z.string().min(1, 'Location is required'),
  imageUrl: z.string().optional(),
  
  equipmentProfile: z.enum(['Standard', 'UPS/BTU']).default('Standard'),
  starterType: z.enum(['VSD', 'Soft Starter', 'DOL', 'Star-Delta', 'None']).default('VSD'),
  mcc: z.string().optional(),
  
  // Starter/VSD fields
  vsdId: z.string().optional(),
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  installationDate: z.date().optional(),
  assignedToId: z.string().optional(),

  // Motor fields
  motorModel: z.string().optional(),
  motorPower: z.coerce.number().optional(),
  motorVoltage: z.coerce.number().optional(),
  motorSerialNumber: z.string().optional(),
  motorFrameType: z.string().optional(),
  motorInstallationDate: z.date().optional(),
  motorAssignedToId: z.string().optional(),

  // Protection fields
  breakerAssetNumber: z.string().optional(),
  breakerLocationHierarchy: z.string().optional(),
  breakerServiceDescription: z.string().optional(),
  breakerManufacturer: z.string().optional(),
  breakerModelRange: z.string().optional(),
  breakerType: z.enum(['MCB', 'MCCB', 'ACB', 'VCB']).optional(),
  breakerRatedVoltage: z.coerce.number().optional(),
  breakerFrameSize: z.coerce.number().optional(),
  breakerBreakingCapacity: z.coerce.number().optional(),
  breakerNumberOfPoles: z.enum(['3', '4']).optional(),
  breakerTripUnitType: z.enum(['Thermal-Magnetic', 'Electronic']).optional(),
  breakerOverloadSetting: z.coerce.number().optional(),
  breakerShortCircuitSetting: z.coerce.number().optional(),
  breakerInstantaneousSetting: z.coerce.number().optional(),
  breakerGroundFaultSetting: z.string().optional(),
  breakerOperationMechanism: z.enum(['Manual', 'Motorized']).optional(),
  breakerMotorVoltage: z.coerce.number().optional(),
  breakerShuntTripVoltage: z.coerce.number().optional(),
  breakerUndervoltageRelease: z.enum(['Yes', 'No']).optional(),
  breakerAuxiliaryContacts: z.string().optional(),
  protectionInstallationDate: z.date().optional(),
  protectionAssignedToId: z.string().optional(),

  // UPS/BTU fields
  upsModel: z.string().optional(),
  upsSerialNumber: z.string().optional(),
  batteryType: z.string().optional(),
  upsInstallationDate: z.date().optional(),
  lastBatteryReplacement: z.date().optional(),
  upsAssignedToId: z.string().optional(),

  // Pump fields
  pumpType: z.string().optional(),
  pumpBrand: z.string().optional(),
  pumpSerialNumber: z.string().optional(),
  pumpManufacturer: z.string().optional(),
  pumpHead: z.coerce.number().optional(),
  flowRate: z.coerce.number().optional(),
  pumpImpellerDiameter: z.coerce.number().optional(),
  pumpCommissionDate: z.date().optional(),
  pumpFlangeSizeIn: z.coerce.number().optional(),
  pumpFlangeSizeOutlet: z.coerce.number().optional(),
  pumpFrameSize: z.string().optional(),
  pumpFrameType: z.string().optional(),
  pumpAssignedToId: z.string().optional(),

  // Gearbox fields
  gearboxModel: z.string().optional(),
  gearboxBrand: z.string().optional(),
  gearboxRatio: z.string().optional(),
  gearboxSerialNumber: z.string().optional(),
  gearboxOilType: z.string().optional(),
  gearboxOilCapacityLiters: z.coerce.number().optional(),
  gearboxAssignedToId: z.string().optional(),

  // Fan fields
  fanType: z.string().optional(),
  fanBrand: z.string().optional(),
  fanModel: z.string().optional(),
  fanSerialNumber: z.string().optional(),
  fanAirflowCFM: z.coerce.number().optional(),
  fanBladeDiameter: z.coerce.number().optional(),
  fanAssignedToId: z.string().optional(),

  // Valve fields
  valveType: z.string().optional(),
  valveBrand: z.string().optional(),
  valveModel: z.string().optional(),
  valveSerialNumber: z.string().optional(),
  valveSizeInches: z.coerce.number().optional(),
  valveActuatorType: z.string().optional(),
  valveAssignedToId: z.string().optional(),
});

const dredgerLocations = ['MPA','MPC','MPD','MPE', "MPC Dry Mining", "MPE Dry Mining"];

function EquipmentFormContent() {
  const { toast } = useToast();
  const firestore = useFirestore();
  const { user } = useUser();
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const usersQuery = useMemoFirebase(() => (user ? collection(firestore, 'users') : null), [firestore, user]);
  const { data: users, isLoading: usersLoading } = useCollection<User>(usersQuery);

  const userRoleRef = useMemoFirebase(() => (user ? doc(firestore, 'users', user.uid) : null), [firestore, user]);
  const { data: userRole } = useDoc<AppUser>(userRoleRef);
  const isClientManager = userRole?.role === 'Client Manager';

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      equipmentId: '',
      equipmentName: '',
      location: '',
      imageUrl: '',
      starterType: 'VSD',
      vsdId: '',
      serialNumber: '',
      model: '',
      installationDate: new Date('2026-01-06'),
    },
  });

  const watchedPlant = useWatch({
    control: form.control,
    name: 'plant',
  });
  
  const watchedDivision = useWatch({
    control: form.control,
    name: 'division',
  });

  const watchedProfile = useWatch({
    control: form.control,
    name: 'equipmentProfile',
  });

  const watchedStarter = useWatch({
    control: form.control,
    name: 'starterType',
  });

  useEffect(() => {
    if (searchParams) {
      const plantParam = searchParams.get('plant') as any;
      const divParam = searchParams.get('division') as any;
      const mccParam = searchParams.get('mcc') as any;
      const locParam = searchParams.get('location') as any;
      
      if (plantParam) form.setValue('plant', plantParam);
      if (divParam) form.setValue('division', divParam);
      if (mccParam) form.setValue('mcc', mccParam);
      if (locParam) form.setValue('location', locParam);
    }
  }, [searchParams, form]);

  const handleAiScanResult = (data: any) => {
    // Fill technical fields from AI extraction
    if (data.model) form.setValue('model', data.model);
    if (data.serialNumber) form.setValue('serialNumber', data.serialNumber);
    if (data.motorModel) form.setValue('motorModel', data.motorModel || data.model);
    if (data.serialNumber) form.setValue('motorSerialNumber', data.serialNumber);
    if (data.motorPower) form.setValue('motorPower', data.motorPower);
    if (data.motorVoltage) form.setValue('motorVoltage', data.motorVoltage);
    if (data.motorFrameType) form.setValue('motorFrameType', data.motorFrameType);
    
    // Attempt to build IDs if empty
    if (!form.getValues('equipmentId') && data.model && data.serialNumber) {
      const slug = `${data.model}-${data.serialNumber}`.toLowerCase().replace(/[^a-z0-9]/g, '-');
      form.setValue('equipmentId', slug);
      form.setValue('vsdId', `vsd-${slug}`);
    }
  };

  function onSubmit(values: z.infer<typeof formSchema>) {
    if (values.plant === 'Mining' && !values.division) {
        form.setError('division', { type: 'manual', message: 'Please select a division for the Mining plant.' });
        return;
    }
    
    const assignedUser = users?.find(u => u.id === values.assignedToId);
    const protectionAssignedUser = users?.find(u => u.id === values.protectionAssignedToId);
    const upsAssignedUser = users?.find(u => u.id === values.upsAssignedToId);
    const motorAssignedUser = users?.find(u => u.id === values.motorAssignedToId);
    const pumpAssignedUser = users?.find(u => u.id === values.pumpAssignedToId);
    const gearboxAssignedUser = users?.find(u => u.id === values.gearboxAssignedToId);
    const fanAssignedUser = users?.find(u => u.id === values.fanAssignedToId);
    const valveAssignedUser = users?.find(u => u.id === values.valveAssignedToId);

    const sanitizedEquipmentId = values.equipmentId
      .trim()
      .replace(/[\/\\?#%]+/g, '-')
      .replace(/\s+/g, '-');
    const equipmentRef = doc(firestore, 'equipment', sanitizedEquipmentId);
    
    // Auto-generate a starter ID if they didn't provide one, but they want a starter
    const finalVsdId = (values.vsdId || `${sanitizedEquipmentId}-starter`)
      .trim()
      .replace(/[\/\\?#%]+/g, '-')
      .replace(/\s+/g, '-');
    const vsdRef = doc(firestore, 'vsds', finalVsdId);

    const equipmentData: Partial<Equipment> = {
      id: sanitizedEquipmentId,
      name: values.equipmentName,
      plant: values.plant,
      vsdId: values.equipmentProfile === 'UPS/BTU' || values.starterType === 'None' ? undefined : finalVsdId,
      mcc: values.mcc,
      location: values.location,
      imageUrl: values.imageUrl,
      upsType: values.equipmentProfile === 'UPS/BTU' ? 'UPS' : undefined,
      lastMaintenance: '2026-01-05',
      nextMaintenance: format(new Date(new Date('2026-01-05').setMonth(new Date('2026-01-05').getMonth() + 3)), "yyyy-MM-dd"),
      totalDowntimeHours: 0,
      installationDate: values.installationDate ? format(values.installationDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"),
      
      breakerAssetNumber: values.breakerAssetNumber,
      breakerLocationHierarchy: values.breakerLocationHierarchy,
      breakerServiceDescription: values.breakerServiceDescription || '',
      breakerManufacturer: values.breakerManufacturer,
      breakerModelRange: values.breakerModelRange,
      breakerType: values.breakerType,
      breakerRatedVoltage: values.breakerRatedVoltage,
      breakerFrameSize: values.breakerFrameSize,
      breakerBreakingCapacity: values.breakerBreakingCapacity,
      breakerNumberOfPoles: values.breakerNumberOfPoles ? parseInt(values.breakerNumberOfPoles) as 3 | 4 : undefined,
      breakerTripUnitType: values.breakerTripUnitType,
      breakerOverloadSetting: values.breakerOverloadSetting,
      breakerShortCircuitSetting: values.breakerShortCircuitSetting,
      breakerInstantaneousSetting: values.breakerInstantaneousSetting,
      breakerGroundFaultSetting: values.breakerGroundFaultSetting,
      breakerOperationMechanism: values.breakerOperationMechanism,
      breakerMotorVoltage: values.breakerMotorVoltage,
      breakerShuntTripVoltage: values.breakerShuntTripVoltage,
      breakerUndervoltageRelease: values.breakerUndervoltageRelease,
      breakerAuxiliaryContacts: values.breakerAuxiliaryContacts,
      protectionInstallationDate: values.protectionInstallationDate ? format(values.protectionInstallationDate, "yyyy-MM-dd") : undefined,
      protectionAssignedToId: values.protectionAssignedToId,
      protectionAssignedToName: protectionAssignedUser?.name,

      upsModel: values.upsModel,
      upsSerialNumber: values.upsSerialNumber,
      batteryType: values.batteryType,
      upsInstallationDate: values.upsInstallationDate ? format(values.upsInstallationDate, "yyyy-MM-dd") : undefined,
      lastBatteryReplacement: values.lastBatteryReplacement ? format(values.lastBatteryReplacement, "yyyy-MM-dd") : undefined,
      upsAssignedToId: values.upsAssignedToId,
      upsAssignedToName: upsAssignedUser?.name,

      motorModel: values.motorModel,
      motorPower: values.motorPower,
      motorVoltage: values.motorVoltage,
      motorSerialNumber: values.motorSerialNumber,
      motorFrameType: values.motorFrameType,
      motorInstallationDate: values.motorInstallationDate ? format(values.motorInstallationDate, "yyyy-MM-dd") : undefined,
      motorAssignedToId: values.motorAssignedToId,
      motorAssignedToName: motorAssignedUser?.name,

      pumpType: values.pumpType,
      pumpBrand: values.pumpBrand,
      pumpSerialNumber: values.pumpSerialNumber,
      pumpManufacturer: values.pumpManufacturer,
      pumpHead: values.pumpHead,
      flowRate: values.flowRate,
      pumpImpellerDiameter: values.pumpImpellerDiameter,
      pumpCommissionDate: values.pumpCommissionDate ? format(values.pumpCommissionDate, "yyyy-MM-dd") : undefined,
      pumpFlangeSizeIn: values.pumpFlangeSizeIn,
      pumpFlangeSizeOutlet: values.pumpFlangeSizeOutlet,
      pumpFrameSize: values.pumpFrameSize,
      pumpFrameType: values.pumpFrameType,
      pumpAssignedToId: values.pumpAssignedToId,
      pumpAssignedToName: pumpAssignedUser?.name,

      gearboxModel: values.gearboxModel,
      gearboxBrand: values.gearboxBrand,
      gearboxRatio: values.gearboxRatio,
      gearboxSerialNumber: values.gearboxSerialNumber,
      gearboxOilType: values.gearboxOilType,
      gearboxOilCapacityLiters: values.gearboxOilCapacityLiters,
      gearboxAssignedToId: values.gearboxAssignedToId,
      gearboxAssignedToName: gearboxAssignedUser?.name,

      fanType: values.fanType,
      fanBrand: values.fanBrand,
      fanModel: values.fanModel,
      fanSerialNumber: values.fanSerialNumber,
      fanAirflowCFM: values.fanAirflowCFM,
      fanBladeDiameter: values.fanBladeDiameter,
      fanAssignedToId: values.fanAssignedToId,
      fanAssignedToName: fanAssignedUser?.name,

      valveType: values.valveType,
      valveBrand: values.valveBrand,
      valveModel: values.valveModel,
      valveSerialNumber: values.valveSerialNumber,
      valveSizeInches: values.valveSizeInches,
      valveActuatorType: values.valveActuatorType,
      valveAssignedToId: values.valveAssignedToId,
      valveAssignedToName: valveAssignedUser?.name,
    };

    if (values.plant === 'Mining' || values.plant === 'Smelter') {
        equipmentData.division = values.division;
    }

    const vsdData: VSD | null = values.equipmentProfile === 'Standard' && (values.starterType as string) !== 'None' ? {
        id: finalVsdId,
        equipmentId: sanitizedEquipmentId,
        model: values.model || '',
        driveType: values.starterType as any,
        serialNumber: values.serialNumber || '',
        installationDate: values.installationDate ? format(values.installationDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"),
        status: 'active',
        assignedToId: values.assignedToId || '',
        assignedToName: assignedUser?.name || '',
    } : null;

    // Strip any undefined fields to prevent Firebase errors
    Object.keys(equipmentData).forEach(key => {
      if ((equipmentData as any)[key] === undefined) {
        delete (equipmentData as any)[key];
      }
    });

    setDocumentNonBlocking(equipmentRef, equipmentData, { merge: true });
    if (vsdData && vsdRef) {
        setDocumentNonBlocking(vsdRef, vsdData, { merge: true });
    }

    toast({
      title: 'Equipment Added',
      description: `Equipment ${values.equipmentName} has been successfully added.`,
    });
    
    // Go back if there's a history, otherwise reset
    if (searchParams?.has('mcc')) {
      router.back();
    } else {
      form.reset();
    }
  }

  const miningDivisions = (backendConfig.entities.Equipment.properties.division.enum || []).filter(d => ["Boosters", "Dredgers", "Pump Stations", "UPS/BTU's", "MPC Dry Mining", "MPE Dry Mining", "Concentrator Plant", "Surge Bin", "Tails Boosters", "Cons Boosters", "Dry Mining", "Common Essential MCC"].includes(d));
  const smelterDivisions = (backendConfig.entities.Equipment.properties.division.enum || []).filter(d => !["Boosters", "Dredgers", "Pump Stations", "UPS/BTU's", "MPC Dry Mining", "MPE Dry Mining", "Concentrator Plant", "Surge Bin", "Tails Boosters", "Cons Boosters", "Dry Mining", "Common Essential MCC"].includes(d));


  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Add New Equipment</h1>
        <p className="text-muted-foreground">
          Capture data for a new equipment cluster.
        </p>
      </header>

      {/* AI Nameplate Scanner Integration */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="text-sm uppercase tracking-wider text-primary font-bold flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> Fast Track Entry
          </CardTitle>
          <CardDescription>Use AI to scan technical details from a nameplate photo.</CardDescription>
        </CardHeader>
        <CardContent>
          <NameplateScanner onDataExtracted={handleAiScanResult} />
        </CardContent>
      </Card>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
           <Card>
            <CardHeader>
              <CardTitle>Equipment Details</CardTitle>
              <CardDescription>Information about the main equipment unit.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="equipmentProfile"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Equipment Profile</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-primary/5 border-primary/20">
                          <SelectValue placeholder="Select equipment profile" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Standard">Standard Motor/Pump System</SelectItem>
                        <SelectItem value="UPS/BTU">UPS/BTU System</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {watchedProfile === 'Standard' && (
                  <FormField
                    control={form.control}
                    name="starterType"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Starter Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select starter type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="VSD">VSD (Variable Speed Drive)</SelectItem>
                            <SelectItem value="Soft Starter">Soft Starter</SelectItem>
                            <SelectItem value="DOL">Direct-On-Line (DOL)</SelectItem>
                            <SelectItem value="Star-Delta">Star-Delta</SelectItem>
                            <SelectItem value="None">None / Direct Feed</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
              )}
              <FormField
                control={form.control}
                name="equipmentId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Equipment ID</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., pump-003" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="equipmentName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Equipment Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Coolant Pump B" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="plant"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Plant</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a plant" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Mining">Mining</SelectItem>
                        <SelectItem value="Smelter">Smelter</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {watchedPlant === 'Mining' && (
                <FormField
                  control={form.control}
                  name="division"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Division</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a division" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {miningDivisions.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
               {watchedPlant === 'Smelter' && (
                <FormField
                  control={form.control}
                  name="division"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Division</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a division" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {smelterDivisions.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
               {watchedPlant === 'Mining' && watchedDivision === 'Dredgers' ? (
                 <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location (Plant Heading)</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a location" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {dredgerLocations.map(loc => <SelectItem key={loc} value={loc}>{loc}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
               ) : (
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Sector C, Line 2" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <div className="md:col-span-2">
                <FormField
                    control={form.control}
                    name="imageUrl"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>Image</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                                <SelectTrigger>
                                <SelectValue placeholder="Select an image for the equipment" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {PlaceHolderImages.map(img => <SelectItem key={img.id} value={img.imageUrl}>{img.description}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                    )}
                />
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {watchedProfile === 'Standard' && (
            <Card>
              <CardHeader>
                  <CardTitle>Protection Details</CardTitle>
                  <CardDescription>Circuit breaker identification, ratings, and settings.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="mb-4 font-medium text-sm text-muted-foreground">Identification & Location</h4>
                  <div className="grid gap-4">
                    <FormField control={form.control} name="breakerAssetNumber" render={({ field }) => (<FormItem><FormLabel>Asset Number / Tag ID</FormLabel><FormControl><Input placeholder="e.g., CB-SUB01-F03" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="breakerLocationHierarchy" render={({ field }) => (<FormItem><FormLabel>Location / Hierarchy</FormLabel><FormControl><Input placeholder="Substation > DB > Cubicle" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="breakerServiceDescription" render={({ field }) => (<FormItem><FormLabel>Service / Description</FormLabel><FormControl><Textarea placeholder="What does it feed? e.g., Conveyor 3 Main Drive" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="breakerManufacturer" render={({ field }) => (<FormItem><FormLabel>Manufacturer</FormLabel><FormControl><Input placeholder="e.g., Schneider, ABB" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="breakerModelRange" render={({ field }) => (<FormItem><FormLabel>Model Range</FormLabel><FormControl><Input placeholder="e.g., Masterpact NW" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="breakerType" render={({ field }) => (<FormItem><FormLabel>Type</FormLabel><Select onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="Select type..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="MCB">MCB (Miniature)</SelectItem><SelectItem value="MCCB">MCCB (Moulded Case)</SelectItem><SelectItem value="ACB">ACB (Air)</SelectItem><SelectItem value="VCB">VCB (Vacuum)</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                  </div>
                </div>
                <Separator/>
                <div>
                  <h4 className="mb-4 font-medium text-sm text-muted-foreground">Electrical Ratings (Hard Limits)</h4>
                   <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="breakerRatedVoltage" render={({ field }) => (<FormItem><FormLabel>Rated Voltage (V)</FormLabel><FormControl><Input type="number" placeholder="e.g., 525" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="breakerFrameSize" render={({ field }) => (<FormItem><FormLabel>Frame Size (A)</FormLabel><FormControl><Input type="number" placeholder="e.g., 400" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="breakerBreakingCapacity" render={({ field }) => (<FormItem><FormLabel>Breaking Capacity (kA)</FormLabel><FormControl><Input type="number" placeholder="e.g., 36" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="breakerNumberOfPoles" render={({ field }) => (<FormItem><FormLabel>Number of Poles</FormLabel><Select onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="3">3-Pole</SelectItem><SelectItem value="4">4-Pole</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                  </div>
                </div>
                <Separator/>
                 <div>
                  <h4 className="mb-4 font-medium text-sm text-muted-foreground">Protection Settings (Soft Limits)</h4>
                   <div className="grid grid-cols-2 gap-4">
                      <FormField control={form.control} name="breakerTripUnitType" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Trip Unit Type</FormLabel><Select onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="Select trip unit..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Thermal-Magnetic">Thermal-Magnetic</SelectItem><SelectItem value="Electronic">Electronic (Micrologic, Ekip, etc.)</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                      <FormField control={form.control} name="breakerOverloadSetting" render={({ field }) => (<FormItem><FormLabel>Overload (Ir)</FormLabel><FormControl><Input type="number" placeholder="e.g., 320" {...field} value={field.value ?? ''} /></FormControl><FormDescription>Long-time current</FormDescription><FormMessage /></FormItem>)} />
                      <FormField control={form.control} name="breakerShortCircuitSetting" render={({ field }) => (<FormItem><FormLabel>Short-Circuit (Isd)</FormLabel><FormControl><Input type="number" placeholder="e.g., 5" {...field} value={field.value ?? ''} /></FormControl><FormDescription>Short-time delay</FormDescription><FormMessage /></FormItem>)} />
                      <FormField control={form.control} name="breakerInstantaneousSetting" render={({ field }) => (<FormItem><FormLabel>Instantaneous (Ii)</FormLabel><FormControl><Input type="number" placeholder="e.g., 10" {...field} value={field.value ?? ''} /></FormControl><FormDescription>Immediate trip</FormDescription><FormMessage /></FormItem>)} />
                      <FormField control={form.control} name="breakerGroundFaultSetting" render={({ field }) => (<FormItem><FormLabel>Ground Fault (Ig)</FormLabel><FormControl><Input placeholder="Sensitivity (A) & Time (s)" {...field} value={field.value ?? ''} /></FormControl><FormDescription>Is it enabled?</FormDescription><FormMessage /></FormItem>)} />
                   </div>
                </div>
                <Separator/>
                <div>
                  <h4 className="mb-4 font-medium text-sm text-muted-foreground">Accessories & Control</h4>
                   <div className="grid grid-cols-2 gap-4">
                     <FormField control={form.control} name="breakerOperationMechanism" render={({ field }) => (<FormItem><FormLabel>Operation Mechanism</FormLabel><Select onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Manual">Manual (Handle)</SelectItem><SelectItem value="Motorized">Motorized (Electrical)</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                     <FormField control={form.control} name="breakerMotorVoltage" render={({ field }) => (<FormItem><FormLabel>Motor Voltage (V)</FormLabel><FormControl><Input type="number" placeholder="110, 230, 24" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                     <FormField control={form.control} name="breakerShuntTripVoltage" render={({ field }) => (<FormItem><FormLabel>Shunt Trip Voltage (V)</FormLabel><FormControl><Input type="number" placeholder="e.g., 220" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                     <FormField control={form.control} name="breakerUndervoltageRelease" render={({ field }) => (<FormItem><FormLabel>Undervoltage Release</FormLabel><Select onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Yes">Yes</SelectItem><SelectItem value="No">No</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                     <FormField control={form.control} name="breakerAuxiliaryContacts" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Auxiliary Contacts</FormLabel><FormControl><Input placeholder="e.g., 2 NO + 2 NC" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  </div>
                </div>
                 <Separator/>
                  <FormField
                      control={form.control}
                      name="protectionInstallationDate"
                      render={({ field }) => (
                      <FormItem className="flex flex-col">
                          <FormLabel>Installation Date</FormLabel>
                          <Popover>
                          <PopoverTrigger asChild>
                              <FormControl>
                              <Button
                                  variant={"outline"}
                                  className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                              >
                                  {field.value ? (format(field.value, "PPP")) : (<span>Pick a date</span>)}
                                  <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                              </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                              <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date()} />
                          </PopoverContent>
                          </Popover>
                          <FormMessage />
                      </FormItem>
                      )}
                  />
                  <FormField
                      control={form.control}
                      name="protectionAssignedToId"
                      render={({ field }) => (
                      <FormItem>
                          <FormLabel>Assigned Protection Technician</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                  <SelectTrigger>
                                      <SelectValue placeholder="Assign a technician..." />
                                  </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                  {usersLoading ? (
                                      <SelectItem value="loading" disabled>Loading users...</SelectItem>
                                  ) : (
                                      <>
                                          <SelectItem value="unassigned">Unassigned</SelectItem>
                                          {users?.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}
                                      </>
                                  )}
                              </SelectContent>
                          </Select>
                          <FormMessage />
                      </FormItem>
                      )}
                  />
              </CardContent>
            </Card>
            )}

            <div className="space-y-8">
              {watchedProfile === 'UPS/BTU' && (
              <Card>
                <CardHeader>
                    <CardTitle>UPS/BTU Details</CardTitle>
                    <CardDescription>Battery backup unit information.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-6">
                    <FormField
                        control={form.control}
                        name="upsModel"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>UPS Model</FormLabel>
                            <FormControl>
                            <Input placeholder="e.g., Eaton 9PX" {...field} value={field.value ?? ''} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="upsSerialNumber"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>UPS Serial Number</FormLabel>
                            <FormControl>
                            <Input placeholder="e.g., SN-UPS-123" {...field} value={field.value ?? ''} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="batteryType"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Battery Type</FormLabel>
                            <FormControl>
                            <Input placeholder="e.g., Lead-Acid, Li-Ion" {...field} value={field.value ?? ''} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="upsInstallationDate"
                        render={({ field }) => (
                        <FormItem className="flex flex-col">
                            <FormLabel>Installation Date</FormLabel>
                            <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                <Button
                                    variant={"outline"}
                                    className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                                >
                                    {field.value ? (format(field.value, "PPP")) : (<span>Pick a date</span>)}
                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date()} />
                            </PopoverContent>
                            </Popover>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="lastBatteryReplacement"
                        render={({ field }) => (
                        <FormItem className="flex flex-col">
                            <FormLabel>Last Battery Replacement</FormLabel>
                            <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                <Button
                                    variant={"outline"}
                                    className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                                >
                                    {field.value ? (format(field.value, "PPP")) : (<span>Pick a date</span>)}
                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date()} />
                            </PopoverContent>
                            </Popover>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="upsAssignedToId"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Assigned UPS Technician</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Assign a technician..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {usersLoading ? (
                                        <SelectItem value="loading" disabled>Loading users...</SelectItem>
                                    ) : (
                                        <>
                                            <SelectItem value="unassigned">Unassigned</SelectItem>
                                            {users?.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}
                                        </>
                                    )}
                                </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                </CardContent>
              </Card>
              )}

              {watchedProfile === 'Standard' && (watchedStarter as string) !== 'None' && (
              <>
              <Card>
                <CardHeader>
                    <CardTitle>{watchedStarter} Information</CardTitle>
                    <CardDescription>Details for the {watchedStarter} controlling this equipment.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-6">
                    <FormField
                        control={form.control}
                        name="vsdId"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>{watchedStarter} ID</FormLabel>
                            <FormControl>
                            <Input placeholder={`e.g., ${watchedStarter.toLowerCase().replace(' ', '-')}-001`} {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="model"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>{watchedStarter} Model</FormLabel>
                            <FormControl>
                            <Input placeholder="e.g., Altek Drive 5000" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="serialNumber"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>{watchedStarter} Serial Number</FormLabel>
                            <FormControl>
                            <Input placeholder="e.g., SN-A1B2-C3D4" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="installationDate"
                        render={({ field }) => (
                        <FormItem className="flex flex-col">
                            <FormLabel>Installation Date</FormLabel>
                            <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                    "w-full pl-3 text-left font-normal",
                                    !field.value && "text-muted-foreground"
                                    )}
                                >
                                    {field.value ? (
                                    format(field.value, "PPP")
                                    ) : (
                                    <span>Pick a date</span>
                                    )}
                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                disabled={(date) =>
                                    date > new Date() || date < new Date("1900-01-01")
                                }
                                />
                            </PopoverContent>
                            </Popover>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="assignedToId"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Assigned {watchedStarter} Technician</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Assign a technician..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {usersLoading ? (
                                        <SelectItem value="loading" disabled>Loading users...</SelectItem>
                                    ) : (
                                        <>
                                            <SelectItem value="unassigned">Unassigned</SelectItem>
                                            {users?.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}
                                        </>
                                    )}
                                </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                </CardContent>
              </Card>
              <Card>
                  <CardHeader>
                      <CardTitle>Motor Information</CardTitle>
                      <CardDescription>Details for the motor driven by the {(watchedStarter as string) !== 'None' ? watchedStarter : 'Direct Feed'}.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-6">
                      <FormField control={form.control} name="motorModel" render={({ field }) => (
                          <FormItem><FormLabel>Motor Model</FormLabel><FormControl><Input placeholder="e.g., WEG W22" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="motorPower" render={({ field }) => (
                          <FormItem><FormLabel>Motor Power (kW)</FormLabel><FormControl><Input type="number" placeholder="e.g., 75" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="motorVoltage" render={({ field }) => (
                          <FormItem><FormLabel>Motor Voltage (V)</FormLabel><FormControl><Input type="number" placeholder="e.g., 400" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="motorSerialNumber" render={({ field }) => (
                          <FormItem><FormLabel>Motor Serial Number</FormLabel><FormControl><Input placeholder="e.g., SN-MOTOR-456" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="motorFrameType" render={({ field }) => (
                          <FormItem><FormLabel>Motor Frame Type</FormLabel><FormControl><Input placeholder="e.g., IEC 132" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField
                        control={form.control}
                        name="motorInstallationDate"
                        render={({ field }) => (
                        <FormItem className="flex flex-col">
                            <FormLabel>Installation Date</FormLabel>
                            <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                <Button
                                    variant={"outline"}
                                    className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                                >
                                    {field.value ? (format(field.value, "PPP")) : (<span>Pick a date</span>)}
                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date()} />
                            </PopoverContent>
                            </Popover>
                            <FormMessage />
                        </FormItem>
                        )}
                      />
                      <FormField control={form.control} name="motorAssignedToId" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Assigned Motor Technician</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                    <SelectTrigger><SelectValue placeholder="Assign a technician..." /></SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {usersLoading ? (
                                        <SelectItem value="loading" disabled>Loading users...</SelectItem>
                                    ) : (
                                        <>
                                            <SelectItem value="unassigned">Unassigned</SelectItem>
                                            {users?.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}
                                        </>
                                    )}
                                </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                      )} />
                  </CardContent>
              </Card>
              </>
              )}
            </div>
          </div>
          
          {watchedProfile === 'Standard' && (
            <>
          <Card>
            <CardHeader>
                <CardTitle>Pump Information</CardTitle>
                <CardDescription>Details for the pump connected to the motor.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
                <div className="space-y-6">
                    <FormField control={form.control} name="pumpType" render={({ field }) => (
                        <FormItem><FormLabel>Pump Type</FormLabel><FormControl><Input placeholder="e.g., Centrifugal" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="pumpBrand" render={({ field }) => (
                        <FormItem><FormLabel>Pump Brand</FormLabel><FormControl><Input placeholder="e.g., KSB" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="pumpSerialNumber" render={({ field }) => (
                        <FormItem><FormLabel>Pump Serial Number</FormLabel><FormControl><Input placeholder="e.g., SN-PUMP-789" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="pumpManufacturer" render={({ field }) => (
                        <FormItem><FormLabel>Manufacturer</FormLabel><FormControl><Input placeholder="e.g., KSB Group" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                </div>
                 <div className="space-y-6">
                    <FormField control={form.control} name="pumpHead" render={({ field }) => (
                        <FormItem><FormLabel>Pump Head (m)</FormLabel><FormControl><Input type="number" placeholder="e.g., 50" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="flowRate" render={({ field }) => (
                        <FormItem><FormLabel>Flow Rate (m³/h)</FormLabel><FormControl><Input type="number" placeholder="e.g., 120" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="pumpImpellerDiameter" render={({ field }) => (
                        <FormItem><FormLabel>Impeller Diameter (mm)</FormLabel><FormControl><Input type="number" placeholder="e.g., 250" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="pumpCommissionDate" render={({ field }) => (
                        <FormItem className="flex flex-col"><FormLabel>Date Commissioned</FormLabel><Popover>
                            <PopoverTrigger asChild><FormControl>
                                <Button variant={"outline"} className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                                    {field.value ? (format(field.value, "PPP")) : (<span>Pick a date</span>)}
                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                            </FormControl></PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date()} /></PopoverContent>
                        </Popover><FormMessage /></FormItem>
                    )} />
                </div>
                 <div className="space-y-6">
                    <FormField control={form.control} name="pumpFlangeSizeIn" render={({ field }) => (
                        <FormItem><FormLabel>Flange Size In (mm)</FormLabel><FormControl><Input type="number" placeholder="e.g., 100" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="pumpFlangeSizeOutlet" render={({ field }) => (
                        <FormItem><FormLabel>Flange Size Outlet (mm)</FormLabel><FormControl><Input type="number" placeholder="e.g., 80" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                </div>
                <div className="space-y-6">
                    <FormField control={form.control} name="pumpFrameSize" render={({ field }) => (
                        <FormItem><FormLabel>Frame Size</FormLabel><FormControl><Input placeholder="e.g., 160M" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="pumpFrameType" render={({ field }) => (
                        <FormItem><FormLabel>Frame Type</FormLabel><FormControl><Input placeholder="e.g., Cast Iron" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                    )} />
                </div>

                <FormField control={form.control} name="pumpAssignedToId" render={({ field }) => (
                    <FormItem className="md:col-span-2">
                        <FormLabel>Assigned Pump Technician</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                                <SelectTrigger><SelectValue placeholder="Assign a technician..." /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {usersLoading ? (
                                    <SelectItem value="loading" disabled>Loading users...</SelectItem>
                                ) : (
                                    <>
                                        <SelectItem value="unassigned">Unassigned</SelectItem>
                                        {users?.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}
                                    </>
                                )}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )}
                />
            </CardContent>
          </Card>
           
          <Card>
            <CardHeader>
                <CardTitle>Gearbox Information</CardTitle>
                <CardDescription>Details for the gearbox (if applicable).</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
                 <FormField control={form.control} name="gearboxModel" render={({ field }) => (<FormItem><FormLabel>Gearbox Model</FormLabel><FormControl><Input placeholder="e.g., Helical G5" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="gearboxBrand" render={({ field }) => (<FormItem><FormLabel>Gearbox Brand</FormLabel><FormControl><Input placeholder="e.g., SEW-Eurodrive" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="gearboxRatio" render={({ field }) => (<FormItem><FormLabel>Gear Ratio</FormLabel><FormControl><Input placeholder="e.g., 50:1" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="gearboxSerialNumber" render={({ field }) => (<FormItem><FormLabel>Gearbox Serial Number</FormLabel><FormControl><Input placeholder="e.g., SN-GB-123" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="gearboxOilType" render={({ field }) => (<FormItem><FormLabel>Oil Type</FormLabel><FormControl><Input placeholder="e.g., ISO VG 220" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="gearboxOilCapacityLiters" render={({ field }) => (<FormItem><FormLabel>Oil Capacity (Liters)</FormLabel><FormControl><Input type="number" placeholder="e.g., 5.5" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="gearboxAssignedToId" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Assigned Gearbox Technician</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Assign a technician..." /></SelectTrigger></FormControl><SelectContent>{usersLoading ? (<SelectItem value="loading" disabled>Loading users...</SelectItem>) : (<><SelectItem value="unassigned">Unassigned</SelectItem>{users?.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}</>)}</SelectContent></Select><FormMessage /></FormItem>)} />
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
                <CardTitle>Fan Information</CardTitle>
                <CardDescription>Details for the fan (if applicable).</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
                 <FormField control={form.control} name="fanType" render={({ field }) => (<FormItem><FormLabel>Fan Type</FormLabel><FormControl><Input placeholder="e.g., Axial, Centrifugal" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="fanBrand" render={({ field }) => (<FormItem><FormLabel>Fan Brand</FormLabel><FormControl><Input placeholder="e.g., Ziehl-Abegg" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="fanModel" render={({ field }) => (<FormItem><FormLabel>Fan Model</FormLabel><FormControl><Input placeholder="e.g., FN050" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="fanSerialNumber" render={({ field }) => (<FormItem><FormLabel>Fan Serial Number</FormLabel><FormControl><Input placeholder="e.g., SN-FAN-456" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="fanAirflowCFM" render={({ field }) => (<FormItem><FormLabel>Airflow (CFM)</FormLabel><FormControl><Input type="number" placeholder="e.g., 5000" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="fanBladeDiameter" render={({ field }) => (<FormItem><FormLabel>Blade Diameter (mm)</FormLabel><FormControl><Input type="number" placeholder="e.g., 500" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="fanAssignedToId" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Assigned Fan Technician</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Assign a technician..." /></SelectTrigger></FormControl><SelectContent>{usersLoading ? (<SelectItem value="loading" disabled>Loading users...</SelectItem>) : (<><SelectItem value="unassigned">Unassigned</SelectItem>{users?.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}</>)}</SelectContent></Select><FormMessage /></FormItem>)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
                <CardTitle>Valve Information</CardTitle>
                <CardDescription>Details for the valve (if applicable).</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
                 <FormField control={form.control} name="valveType" render={({ field }) => (<FormItem><FormLabel>Valve Type</FormLabel><FormControl><Input placeholder="e.g., Ball, Gate, Butterfly" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="valveBrand" render={({ field }) => (<FormItem><FormLabel>Valve Brand</FormLabel><FormControl><Input placeholder="e.g., Fisher" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="valveModel" render={({ field }) => (<FormItem><FormLabel>Valve Model</FormLabel><FormControl><Input placeholder="e.g., Vee-Ball V150" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="valveSerialNumber" render={({ field }) => (<FormItem><FormLabel>Valve Serial Number</FormLabel><FormControl><Input placeholder="e.g., SN-VALVE-789" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="valveSizeInches" render={({ field }) => (<FormItem><FormLabel>Valve Size (Inches)</FormLabel><FormControl><Input type="number" placeholder="e.g., 6" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="valveActuatorType" render={({ field }) => (<FormItem><FormLabel>Actuator Type</FormLabel><FormControl><Input placeholder="e.g., Manual, Electric, Pneumatic" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                 <FormField control={form.control} name="valveAssignedToId" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Assigned Valve Technician</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Assign a technician..." /></SelectTrigger></FormControl><SelectContent>{usersLoading ? (<SelectItem value="loading" disabled>Loading users...</SelectItem>) : (<><SelectItem value="unassigned">Unassigned</SelectItem>{users?.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}</>)}</SelectContent></Select><FormMessage /></FormItem>)} />
            </CardContent>
          </Card>
          </>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={isClientManager}>Save Equipment</Button>
          </div>
        </form>
      </Form>
    </div>
  );
}

export default function NewEquipmentPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" /></div>}>
      <EquipmentFormContent />
    </Suspense>
  );
}
