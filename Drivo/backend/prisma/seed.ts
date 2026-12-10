import { FuelType, PrismaClient, Transmission, VehicleStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Drivo database...');

  // 1. Branches
  const branchesData = [
    {
      name: 'Downtown Hub',
      address: '120 Main Street',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      phone: '+1-512-555-0101',
      email: 'downtown@drivo.local',
      openingTime: '07:00',
      closingTime: '22:00',
      isActive: true,
    },
    {
      name: 'Airport Terminal',
      address: '3600 Presidential Blvd',
      city: 'Austin',
      state: 'TX',
      postalCode: '78719',
      phone: '+1-512-555-0102',
      email: 'airport@drivo.local',
      openingTime: '00:00',
      closingTime: '23:59',
      isActive: true,
    },
    {
      name: 'Tech Park Station',
      address: '11500 Burnet Road',
      city: 'Austin',
      state: 'TX',
      postalCode: '78758',
      phone: '+1-512-555-0103',
      email: 'techpark@drivo.local',
      openingTime: '08:00',
      closingTime: '20:00',
      isActive: true,
    },
  ];

  const branches: Record<string, string> = {};
  for (const branch of branchesData) {
    const saved = await prisma.branch.upsert({
      where: {
        name_city: {
          name: branch.name,
          city: branch.city,
        },
      },
      update: branch,
      create: branch,
    });
    branches[branch.name] = saved.id;
  }

  // 2. Vehicle Categories
  const categoriesData = [
    {
      name: 'Economy',
      description: 'Fuel-efficient compact cars ideal for daily city commutes.',
      baseDailyRate: '39.00',
      depositAmount: '200.00',
    },
    {
      name: 'Sedan',
      description: 'Comfortable mid-size sedans for business and family travel.',
      baseDailyRate: '59.00',
      depositAmount: '300.00',
    },
    {
      name: 'SUV',
      description: 'Spacious utility vehicles suited for road trips and group travel.',
      baseDailyRate: '85.00',
      depositAmount: '450.00',
    },
    {
      name: 'Electric',
      description: 'Zero-emission electric vehicles with modern driver-assist features.',
      baseDailyRate: '95.00',
      depositAmount: '500.00',
    },
  ];

  const categories: Record<string, string> = {};
  for (const category of categoriesData) {
    const saved = await prisma.vehicleCategory.upsert({
      where: { name: category.name },
      update: category,
      create: category,
    });
    categories[category.name] = saved.id;
  }

  // 3. Vehicles
  const vehiclesData = [
    {
      branchId: branches['Downtown Hub'],
      categoryId: categories['Economy'],
      make: 'Toyota',
      model: 'Corolla',
      year: 2024,
      licensePlate: 'DRV-1001',
      vin: 'JTDBPRFE3R3001001',
      transmission: Transmission.AUTOMATIC,
      fuelType: FuelType.HYBRID,
      seats: 5,
      mileage: 12400,
      dailyRateOverride: null,
      status: VehicleStatus.AVAILABLE,
      features: ['Apple CarPlay', 'Backup Camera', 'Lane Assist'],
    },
    {
      branchId: branches['Airport Terminal'],
      categoryId: categories['Economy'],
      make: 'Honda',
      model: 'Civic',
      year: 2024,
      licensePlate: 'DRV-1002',
      vin: '2HGFE2F59RH001002',
      transmission: Transmission.AUTOMATIC,
      fuelType: FuelType.PETROL,
      seats: 5,
      mileage: 9800,
      dailyRateOverride: '42.00',
      status: VehicleStatus.AVAILABLE,
      features: ['Adaptive Cruise Control', 'Bluetooth', 'USB-C'],
    },
    {
      branchId: branches['Downtown Hub'],
      categoryId: categories['Sedan'],
      make: 'Hyundai',
      model: 'Sonata',
      year: 2024,
      licensePlate: 'DRV-2001',
      vin: '5NPEH4J29RH002001',
      transmission: Transmission.AUTOMATIC,
      fuelType: FuelType.PETROL,
      seats: 5,
      mileage: 15200,
      dailyRateOverride: null,
      status: VehicleStatus.AVAILABLE,
      features: ['Heated Seats', 'Blind Spot Monitor', 'Apple CarPlay'],
    },
    {
      branchId: branches['Airport Terminal'],
      categoryId: categories['SUV'],
      make: 'Toyota',
      model: 'RAV4',
      year: 2025,
      licensePlate: 'DRV-3001',
      vin: '2T3P1RFV8SW003001',
      transmission: Transmission.AUTOMATIC,
      fuelType: FuelType.HYBRID,
      seats: 5,
      mileage: 6100,
      dailyRateOverride: null,
      status: VehicleStatus.AVAILABLE,
      features: ['AWD', 'Panoramic Roof', 'Apple CarPlay', '360 Camera'],
    },
    {
      branchId: branches['Tech Park Station'],
      categoryId: categories['SUV'],
      make: 'Ford',
      model: 'Explorer',
      year: 2024,
      licensePlate: 'DRV-3002',
      vin: '1FMSK8DH7RG003002',
      transmission: Transmission.AUTOMATIC,
      fuelType: FuelType.PETROL,
      seats: 7,
      mileage: 18500,
      dailyRateOverride: '92.00',
      status: VehicleStatus.AVAILABLE,
      features: ['7-Seater', 'Tri-Zone Climate', 'Tow Package'],
    },
    {
      branchId: branches['Tech Park Station'],
      categoryId: categories['Electric'],
      make: 'Tesla',
      model: 'Model 3',
      year: 2025,
      licensePlate: 'DRV-4001',
      vin: '5YJ3E1EA8SF004001',
      transmission: Transmission.AUTOMATIC,
      fuelType: FuelType.ELECTRIC,
      seats: 5,
      mileage: 4300,
      dailyRateOverride: null,
      status: VehicleStatus.AVAILABLE,
      features: ['Autopilot', '340mi Range', 'Fast Charging', 'Glass Roof'],
    },
  ];

  for (const vehicle of vehiclesData) {
    await prisma.vehicle.upsert({
      where: { licensePlate: vehicle.licensePlate },
      update: vehicle,
      create: vehicle,
    });
  }

  console.log(
    `Seeded ${branchesData.length} branches, ${categoriesData.length} categories, and ${vehiclesData.length} vehicles.`,
  );
}

main()
  .catch((error) => {
    console.error('Error seeding database:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
