import {
  EfficiencyUnit,
  FuelType,
  ListingStatus,
  OwnerApprovalStatus,
  PrismaClient,
  Transmission,
  UserRole,
  UserStatus,
  VehicleBodyCategory,
  VehicleDiscountType,
  VehiclePhotoSlot,
  VehicleStatus,
} from '@prisma/client';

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

  // 4. Owner Businesses (2 Approved + 1 Suspended) & Owner Car Listings (INR Paise)
  const seededOwners = [
    {
      user: {
        email: 'owner.ahmedabad@drivo.local',
        fullName: 'Aarav Patel',
        phone: '+91 98250 11223',
      },
      business: {
        businessName: 'Sabarmati Drives',
        businessAddress: '14 CG Road, Navrangpura, Ahmedabad 380009',
        phone: '+91 98250 11223',
        status: OwnerApprovalStatus.APPROVED,
      },
      branch: {
        name: 'Navrangpura Hub',
        area: 'Navrangpura',
        address: 'Shop 4, Titanium Square, CG Road',
        city: 'Ahmedabad',
        state: 'Gujarat',
        postalCode: '380009',
        phone: '+91 98250 11223',
        email: 'navrangpura@sabarmatidrives.local',
        openingTime: '07:00',
        closingTime: '22:00',
      },
      cars: [
        {
          make: 'Hyundai',
          model: 'i20',
          variant: 'Asta (O)',
          year: 2024,
          registrationNumber: 'GJ01AB1234',
          color: 'Polar White',
          bodyCategory: VehicleBodyCategory.HATCHBACK,
          transmission: Transmission.MANUAL,
          fuelType: FuelType.PETROL,
          seats: 5,
          luggageBags: 2,
          efficiencyValue: '19.50',
          efficiencyUnit: EfficiencyUnit.KMPL,
          batteryKwh: null,
          odometerKm: 14200,
          dailyRatePaise: 149900,
          securityDepositPaise: 300000,
          kmLimitPerDay: 250,
          extraKmRatePaise: 1200,
          minRentalDays: 1,
          maxRentalDays: 30,
          description: 'Clean, fuel-efficient city hatchback maintained in Navrangpura.',
          features: ['AC', 'BLUETOOTH', 'USB_CHARGER', 'REVERSE_CAMERA', 'AIRBAGS', 'ABS'],
          placeholderUrl: '/images/cars/hatchback.svg',
          discount: {
            label: '3-day city getaway (10% off)',
            type: VehicleDiscountType.PERCENT,
            value: 10,
            minRentalDays: 3,
          },
        },
        {
          make: 'Maruti',
          model: 'Ertiga',
          variant: 'ZXi CNG',
          year: 2024,
          registrationNumber: '23BH4512AA',
          color: 'Pearl Silver',
          bodyCategory: VehicleBodyCategory.MUV,
          transmission: Transmission.MANUAL,
          fuelType: FuelType.CNG,
          seats: 7,
          luggageBags: 4,
          efficiencyValue: '26.10',
          efficiencyUnit: EfficiencyUnit.KM_PER_KG,
          batteryKwh: null,
          odometerKm: 19800,
          dailyRatePaise: 249900,
          securityDepositPaise: 400000,
          kmLimitPerDay: 300,
          extraKmRatePaise: 1400,
          minRentalDays: 1,
          maxRentalDays: 21,
          description: 'Spacious 7-seater CNG family MUV ideal for highway trips across Gujarat.',
          features: ['AC', 'BLUETOOTH', 'USB_CHARGER', 'AIRBAGS', 'ABS'],
          placeholderUrl: '/images/cars/suv.svg',
          discount: {
            label: 'Flat ₹200 off per day (2+ days)',
            type: VehicleDiscountType.FLAT,
            value: 20000,
            minRentalDays: 2,
          },
        },
      ],
    },
    {
      user: {
        email: 'owner.bengaluru@drivo.local',
        fullName: 'Meera Nair',
        phone: '+91 98450 33445',
      },
      business: {
        businessName: 'Indiranagar Fleet Co.',
        businessAddress: '100 Feet Road, Indiranagar, Bengaluru 560038',
        phone: '+91 98450 33445',
        status: OwnerApprovalStatus.APPROVED,
      },
      branch: {
        name: 'Indiranagar Hub',
        area: 'Indiranagar',
        address: '82, 12th Main, HAL 2nd Stage',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        phone: '+91 98450 33445',
        email: 'indiranagar@fleetco.local',
        openingTime: '06:30',
        closingTime: '23:00',
      },
      cars: [
        {
          make: 'Tata',
          model: 'Nexon EV',
          variant: 'Empowered + LR',
          year: 2025,
          registrationNumber: 'KA03MN4567',
          color: 'Intensi Teal',
          bodyCategory: VehicleBodyCategory.SUV,
          transmission: Transmission.AUTOMATIC,
          fuelType: FuelType.ELECTRIC,
          seats: 5,
          luggageBags: 3,
          efficiencyValue: '465.00',
          efficiencyUnit: EfficiencyUnit.RANGE_KM,
          batteryKwh: '40.50',
          odometerKm: 5400,
          dailyRatePaise: 279900,
          securityDepositPaise: 500000,
          kmLimitPerDay: null,
          extraKmRatePaise: null,
          minRentalDays: 1,
          maxRentalDays: 15,
          description: 'Zero-emission electric SUV with fast charging and ventilated seats.',
          features: [
            'AC',
            'BLUETOOTH',
            'USB_CHARGER',
            'SUNROOF',
            'REVERSE_CAMERA',
            'GPS',
            'AIRBAGS',
            'ABS',
          ],
          placeholderUrl: '/images/cars/ev-suv.svg',
          discount: null,
        },
        {
          make: 'Honda',
          model: 'City',
          variant: 'e:HEV ZX',
          year: 2024,
          registrationNumber: 'KA05CD7890',
          color: 'Obsidian Blue',
          bodyCategory: VehicleBodyCategory.SEDAN,
          transmission: Transmission.AUTOMATIC,
          fuelType: FuelType.HYBRID,
          seats: 5,
          luggageBags: 3,
          efficiencyValue: '27.10',
          efficiencyUnit: EfficiencyUnit.KMPL,
          batteryKwh: null,
          odometerKm: 11200,
          dailyRatePaise: 259900,
          securityDepositPaise: 450000,
          kmLimitPerDay: 300,
          extraKmRatePaise: 1500,
          minRentalDays: 1,
          maxRentalDays: 30,
          description:
            'Executive strong-hybrid sedan with smooth CVT drive for Bengaluru commutes.',
          features: [
            'AC',
            'BLUETOOTH',
            'USB_CHARGER',
            'SUNROOF',
            'REVERSE_CAMERA',
            'AIRBAGS',
            'ABS',
          ],
          placeholderUrl: '/images/cars/sedan.jpg',
          discount: {
            label: 'Weekly hybrid special (15% off)',
            type: VehicleDiscountType.PERCENT,
            value: 15,
            minRentalDays: 7,
          },
        },
      ],
    },
    {
      user: {
        email: 'owner.suspended@drivo.local',
        fullName: 'Vikram Deshmukh',
        phone: '+91 98230 99001',
      },
      business: {
        businessName: 'Deccan Suspended Auto',
        businessAddress: '22 High Street, Baner, Pune 411045',
        phone: '+91 98230 99001',
        status: OwnerApprovalStatus.SUSPENDED,
      },
      branch: {
        name: 'Baner Hub',
        area: 'Baner',
        address: 'Plot 22, Baner Road',
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411045',
        phone: '+91 98230 99001',
        email: 'baner@deccanauto.local',
        openingTime: '08:00',
        closingTime: '21:00',
      },
      cars: [
        {
          make: 'Tata',
          model: 'Punch',
          variant: 'Creative',
          year: 2024,
          registrationNumber: 'MH12ZZ8888',
          color: 'Daytona Grey',
          bodyCategory: VehicleBodyCategory.SUV,
          transmission: Transmission.MANUAL,
          fuelType: FuelType.PETROL,
          seats: 5,
          luggageBags: 2,
          efficiencyValue: '18.80',
          efficiencyUnit: EfficiencyUnit.KMPL,
          batteryKwh: null,
          odometerKm: 16400,
          dailyRatePaise: 139900,
          securityDepositPaise: 250000,
          kmLimitPerDay: 200,
          extraKmRatePaise: 1000,
          minRentalDays: 1,
          maxRentalDays: 14,
          description: 'Compact SUV belonging to a suspended business (hidden from public API).',
          features: ['AC', 'BLUETOOTH', 'AIRBAGS', 'ABS'],
          placeholderUrl: '/images/cars/suv.svg',
          discount: null,
        },
      ],
    },
  ];

  const slotList: VehiclePhotoSlot[] = [
    VehiclePhotoSlot.FRONT,
    VehiclePhotoSlot.REAR,
    VehiclePhotoSlot.SIDE,
    VehiclePhotoSlot.INTERIOR,
  ];
  const insuranceExpiry = new Date('2028-06-30T00:00:00.000Z');
  const pucExpiry = new Date('2027-06-30T00:00:00.000Z');
  const now = new Date();

  let seededListingCount = 0;

  for (const entry of seededOwners) {
    const ownerUser = await prisma.user.upsert({
      where: { email: entry.user.email },
      update: {
        fullName: entry.user.fullName,
        phone: entry.user.phone,
        role: UserRole.OWNER,
        status: UserStatus.ACTIVE,
        isActive: true,
        emailVerifiedAt: now,
      },
      create: {
        email: entry.user.email,
        fullName: entry.user.fullName,
        phone: entry.user.phone,
        passwordHash: null,
        role: UserRole.OWNER,
        status: UserStatus.ACTIVE,
        isActive: true,
        emailVerifiedAt: now,
      },
    });

    const business = await prisma.ownerBusiness.upsert({
      where: { userId: ownerUser.id },
      update: {
        businessName: entry.business.businessName,
        businessAddress: entry.business.businessAddress,
        phone: entry.business.phone,
        status: entry.business.status,
        reviewedAt: now,
      },
      create: {
        userId: ownerUser.id,
        businessName: entry.business.businessName,
        businessAddress: entry.business.businessAddress,
        phone: entry.business.phone,
        status: entry.business.status,
        reviewedAt: now,
      },
    });

    const branch = await prisma.branch.upsert({
      where: {
        name_city: {
          name: entry.branch.name,
          city: entry.branch.city,
        },
      },
      update: {
        ...entry.branch,
        businessId: business.id,
      },
      create: {
        ...entry.branch,
        businessId: business.id,
      },
    });

    for (const car of entry.cars) {
      const categoryKey =
        car.bodyCategory === VehicleBodyCategory.SEDAN
          ? 'Sedan'
          : car.fuelType === FuelType.ELECTRIC
            ? 'Electric'
            : car.bodyCategory === VehicleBodyCategory.SUV ||
                car.bodyCategory === VehicleBodyCategory.MUV
              ? 'SUV'
              : 'Economy';

      const existingCar = await prisma.vehicle.findFirst({
        where: {
          registrationNumber: car.registrationNumber,
          listingStatus: { not: ListingStatus.ARCHIVED },
        },
        select: { id: true },
      });

      const vehiclePayload = {
        businessId: business.id,
        branchId: branch.id,
        categoryId: categories[categoryKey],
        make: car.make,
        model: car.model,
        variant: car.variant,
        year: car.year,
        registrationNumber: car.registrationNumber,
        color: car.color,
        bodyCategory: car.bodyCategory,
        licensePlate: car.registrationNumber,
        transmission: car.transmission,
        fuelType: car.fuelType,
        seats: car.seats,
        luggageBags: car.luggageBags,
        efficiencyValue: car.efficiencyValue,
        efficiencyUnit: car.efficiencyUnit,
        batteryKwh: car.batteryKwh,
        mileage: car.odometerKm,
        odometerKm: car.odometerKm,
        insuranceValidUntil: insuranceExpiry,
        pucValidUntil: pucExpiry,
        dailyRateOverride: (car.dailyRatePaise / 100).toFixed(2),
        dailyRatePaise: car.dailyRatePaise,
        securityDepositPaise: car.securityDepositPaise,
        kmLimitPerDay: car.kmLimitPerDay,
        extraKmRatePaise: car.extraKmRatePaise,
        minRentalDays: car.minRentalDays,
        maxRentalDays: car.maxRentalDays,
        description: car.description,
        status: VehicleStatus.AVAILABLE,
        listingStatus: ListingStatus.LIVE,
        publishedAt: now,
        features: car.features,
      };

      const savedVehicle = existingCar
        ? await prisma.vehicle.update({
            where: { id: existingCar.id },
            data: vehiclePayload,
          })
        : await prisma.vehicle.create({
            data: vehiclePayload,
          });

      seededListingCount += 1;

      for (const slot of slotList) {
        await prisma.vehiclePhoto.upsert({
          where: {
            vehicleId_slot: {
              vehicleId: savedVehicle.id,
              slot,
            },
          },
          update: {
            storageKey: car.placeholderUrl,
            variants: {
              w480: { url: car.placeholderUrl, width: 480, height: 320, bytes: 0 },
              w960: { url: car.placeholderUrl, width: 960, height: 640, bytes: 0 },
              w1600: { url: car.placeholderUrl, width: 1600, height: 1067, bytes: 0 },
            },
          },
          create: {
            vehicleId: savedVehicle.id,
            slot,
            storageKey: car.placeholderUrl,
            variants: {
              w480: { url: car.placeholderUrl, width: 480, height: 320, bytes: 0 },
              w960: { url: car.placeholderUrl, width: 960, height: 640, bytes: 0 },
              w1600: { url: car.placeholderUrl, width: 1600, height: 1067, bytes: 0 },
            },
            blurDataUrl:
              'data:image/gif;base64,R0lGODlhAQABAIAAAMLCwgAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==',
            originalBytes: 0,
          },
        });
      }

      if (car.discount) {
        const existingDiscount = await prisma.vehicleDiscount.findFirst({
          where: { vehicleId: savedVehicle.id, label: car.discount.label },
          select: { id: true },
        });
        if (!existingDiscount) {
          await prisma.vehicleDiscount.create({
            data: {
              vehicleId: savedVehicle.id,
              label: car.discount.label,
              type: car.discount.type,
              value: car.discount.value,
              minRentalDays: car.discount.minRentalDays,
              isActive: true,
            },
          });
        }
      }
    }
  }

  console.log(
    `Seeded ${branchesData.length} legacy branches, ${categoriesData.length} categories, ${vehiclesData.length} legacy vehicles, ${seededOwners.length} owner businesses, and ${seededListingCount} owner car listings.`,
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
