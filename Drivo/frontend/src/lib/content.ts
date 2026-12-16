export interface LandingSampleCar {
  id: string;
  name: string;
  year: number;
  category: 'All' | 'Hatchback' | 'Sedan' | 'SUV' | 'EV';
  bodyKind: 'hatch' | 'suv' | 'sedan';
  bodyColor: '#101D35' | '#00C2B8' | '#64748B' | '#E6ECF3';
  city: string;
  seats: number;
  transmission: string;
  fuel: string;
  dailyPriceInr: number;
  rating: number;
  reviewCount: number;
  deliveryAvailable: boolean;
  imageUrl: string;
  isSample: true;
}

export const LANDING_CONTENT = {
  skipToContent: 'Skip to content',
  nav: {
    links: [
      { label: 'Find a car', href: '#popular-cars' },
      { label: 'How it works', href: '#how-it-works' },
      { label: 'For owners', href: '#owners' },
    ],
  },
  hero: {
    subCopy:
      'Rent self-drive cars from verified local owners. Pick a city and your dates, see the full price, then book.',
    searchCta: 'Search cars',
    cityLabel: 'City',
    cityPlaceholder: 'Where do you need a car?',
    cities: ['Ahmedabad', 'Vadodara', 'Surat', 'Rajkot', 'Mumbai', 'Pune'],
    pickupLabel: 'Pick-up',
    returnLabel: 'Return',
    trustPoints: [
      'Owners checked by an admin',
      'No double bookings',
      'Full price before you pay',
    ],
  },
  numbers: {
    title: 'Drivo, by the numbers',
    subtitle: 'Counted from live listings and bookings, not estimated.',
    badge: 'Live',
    items: [
      {
        key: 'vehicles',
        label: 'Cars on Drivo',
        note: 'Ready to book right now.',
      },
      {
        key: 'owners',
        label: 'Verified owners',
        note: 'Each one approved by an admin.',
      },
      {
        key: 'cities',
        label: 'Cities',
        note: 'Where you can pick up a car.',
      },
      {
        key: 'completedTrips',
        label: 'Trips completed',
        note: 'Finished and returned.',
      },
    ] as const,
  },
  taglineStatement: {
    lines: [
      'Every owner reviewed by an admin.',
      'Every rupee shown before you pay.',
    ],
  },
  popularCars: {
    title: 'Popular on Drivo',
    subtitle: 'Cars from approved owners, with the price per day.',
    sampleNote:
      'Sample cars for display preview. Once owners publish vehicles with Cloudinary photos, real listings appear here.',
    emptyTitle: 'No cars listed yet',
    emptyDescription:
      'Verified owners are onboarding their vehicles right now. Check back shortly or become the first owner in your city.',
    browseCta: 'Browse all cars',
    categories: ['All', 'SUV', 'Hatchback', 'Sedan', 'EV'] as const,
    sampleCars: [
      {
        id: 'sample-i20',
        name: 'Hyundai i20',
        year: 2024,
        category: 'Hatchback',
        bodyKind: 'hatch',
        bodyColor: '#101D35',
        city: 'Ahmedabad',
        seats: 5,
        transmission: 'Manual',
        fuel: 'Petrol',
        dailyPriceInr: 1499,
        rating: 4.8,
        reviewCount: 34,
        deliveryAvailable: true,
        imageUrl: '/images/cars/hatchback.svg',
        isSample: true,
      },
      {
        id: 'sample-punch-ev',
        name: 'Tata Punch EV',
        year: 2025,
        category: 'EV',
        bodyKind: 'hatch',
        bodyColor: '#00C2B8',
        city: 'Bengaluru',
        seats: 5,
        transmission: 'Automatic',
        fuel: 'Electric',
        dailyPriceInr: 2199,
        rating: 4.7,
        reviewCount: 21,
        deliveryAvailable: true,
        imageUrl: '/images/cars/ev-suv.svg',
        isSample: true,
      },
      {
        id: 'sample-nexon',
        name: 'Tata Nexon',
        year: 2024,
        category: 'SUV',
        bodyKind: 'suv',
        bodyColor: '#64748B',
        city: 'Mumbai',
        seats: 5,
        transmission: 'Manual',
        fuel: 'Diesel',
        dailyPriceInr: 2299,
        rating: 4.6,
        reviewCount: 48,
        deliveryAvailable: false,
        imageUrl: '/images/cars/suv.svg',
        isSample: true,
      },
      {
        id: 'sample-dzire',
        name: 'Maruti Dzire',
        year: 2023,
        category: 'Sedan',
        bodyKind: 'sedan',
        bodyColor: '#E6ECF3',
        city: 'Surat',
        seats: 5,
        transmission: 'Manual',
        fuel: 'CNG',
        dailyPriceInr: 1299,
        rating: 4.7,
        reviewCount: 62,
        deliveryAvailable: true,
        imageUrl: '/images/cars/sedan.jpg',
        isSample: true,
      },
      {
        id: 'sample-thar',
        name: 'Mahindra Thar',
        year: 2024,
        category: 'SUV',
        bodyKind: 'suv',
        bodyColor: '#00C2B8',
        city: 'Pune',
        seats: 4,
        transmission: 'Manual',
        fuel: 'Diesel',
        dailyPriceInr: 3199,
        rating: 4.9,
        reviewCount: 17,
        deliveryAvailable: false,
        imageUrl: '/images/cars/suv.svg',
        isSample: true,
      },
      {
        id: 'sample-city',
        name: 'Honda City',
        year: 2023,
        category: 'Sedan',
        bodyKind: 'sedan',
        bodyColor: '#101D35',
        city: 'Vadodara',
        seats: 5,
        transmission: 'Automatic',
        fuel: 'Petrol',
        dailyPriceInr: 2399,
        rating: 4.8,
        reviewCount: 39,
        deliveryAvailable: true,
        imageUrl: '/images/cars/sedan.jpg',
        isSample: true,
      },
    ] satisfies LandingSampleCar[],
  },
  whyDrivo: {
    title: 'What you can count on',
    subtitle: 'Four things the platform is built around.',
    rows: [
      {
        id: 'owners-checked',
        title: 'Owners are checked first',
        description:
          "A Drivo admin reviews every owner's business documents before their cars appear in search.",
        requiresPrahari: false,
      },
      {
        id: 'dates-hold',
        title: 'Dates that hold',
        description:
          "Every booking is checked on the server, so two people can't get the same car for the same days.",
        requiresPrahari: false,
      },
      {
        id: 'full-price',
        title: 'The full price up front',
        description:
          'Rent, add-ons, taxes and the refundable deposit are shown before you confirm.',
        requiresPrahari: false,
      },
      {
        id: 'prahari',
        title: 'Answers that are checked (Prahari)',
        description:
          "When the assistant answers a question about a car or a trip, the answer is compared with live booking data first. Anything it can't verify is flagged.",
        requiresPrahari: true,
      },
    ],
  },
  howItWorks: {
    title: 'From search to keys in five steps',
    steps: [
      {
        step: 1,
        title: 'Search',
        description: 'Pick your city and dates.',
      },
      {
        step: 2,
        title: 'Compare',
        description: 'See price, owner and car details.',
      },
      {
        step: 3,
        title: 'Book',
        description: 'Confirm and pay. The dates are held for you.',
      },
      {
        step: 4,
        title: 'Pick up',
        description: 'Show your licence, check the car, get the keys.',
      },
      {
        step: 5,
        title: 'Drive and return',
        description: 'Return on time and get your deposit back.',
      },
    ],
  },
  ownerCta: {
    title: 'Got a car that sits idle? List it on Drivo.',
    body: 'Register as an owner, send your business documents, and publish your cars once an admin approves them.',
    primaryCta: 'Become an owner',
    primaryHref: '/register/owner',
    secondaryCta: 'How approval works',
    secondaryHref: '#how-it-works',
    flow: [
      {
        step: 1,
        title: 'Register as an owner',
        detail: 'Create your account and business profile.',
        tag: null,
        isFinal: false,
      },
      {
        step: 2,
        title: 'Add your business documents',
        detail: 'Licence, registration and address proof.',
        tag: 'In review',
        isFinal: false,
      },
      {
        step: 3,
        title: 'A Drivo admin reviews them',
        detail: 'You get an email when there is a decision.',
        tag: null,
        isFinal: false,
      },
      {
        step: 4,
        title: 'Your cars go live',
        detail: 'Customers can find and book them.',
        tag: 'Live',
        isFinal: true,
      },
    ],
  },
  footer: {
    description: 'Self-drive car rental from verified local owners.',
    columns: [
      {
        heading: 'Renters',
        links: [
          { label: 'Find a car', href: '/cars' },
          { label: 'How it works', href: '#how-it-works' },
          { label: 'What you can count on', href: '#why-drivo' },
        ],
      },
      {
        heading: 'Owners',
        links: [
          { label: 'List your car', href: '/register/owner' },
          { label: 'Approval guide', href: '#owners' },
          { label: 'Owner login', href: '/login?as=owner' },
        ],
      },
      {
        heading: 'Company',
        links: [
          { label: 'Sign in', href: '/login' },
          { label: 'Terms of service', href: '/terms' },
          { label: 'Privacy policy', href: '/privacy' },
        ],
      },
    ],
  },
} as const;
