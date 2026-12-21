/**
 * Metadata for every YouTube video embedded on the site, keyed by video id.
 * Used to emit schema.org VideoObject JSON-LD and video sitemap entries —
 * Google requires name, description, thumbnailUrl and uploadDate for a video
 * to be eligible for video results.
 *
 * Snapshot taken from the public YouTube watch pages on 2026-12-22. When a
 * new video is added to MACHINE_VIDEOS (lib/catalog.ts) or the about page,
 * add its entry here; ids with no entry are simply skipped by the schema
 * helpers rather than emitting invalid markup.
 */
/** Site-level (non-product) videos. Product videos live in MACHINE_VIDEOS. */
export const ABOUT_BUILD_VIDEO_URL = 'https://youtu.be/x4tT150-Q6M';

export type VideoMeta = {
  title: string;
  description: string;
  /** ISO 8601 with offset, as published by YouTube. */
  uploadDate: string;
  /** ISO 8601 duration. */
  duration: string;
};

export const VIDEO_META: Record<string, VideoMeta> = {
  'i4vZUt494pE': {
    title: "Sealing Machine",
    description: "Take a closer look at the sealing machine in action—from material feeding to the final sealed result. This process ensures strong, consistent seals that help ...",
    uploadDate: '2026-03-26T20:55:24-07:00',
    duration: 'PT1M3S',
  },
  'eWdoGP3RS2o': {
    title: "Compilation of top labelling machine",
    description: "Auraplex Presents, The Top Labelling Machine - A Compilation of Malaysia's Premier Top Labelling MachinesIn the heart of Seri Kembangan, Selangor, Auraplex e...",
    uploadDate: '2025-06-17T01:23:27-07:00',
    duration: 'PT5M25S',
  },
  'Nx6prup3wlU': {
    title: "Top Labelling Machine for Pouch",
    description: "Witness the Pinnacle of Precision! In this video, we're showcasing the TOP labelling machines at Auraplex, specifically designed for flawless pouch labe...",
    uploadDate: '2025-04-05T02:40:53-07:00',
    duration: 'PT1M14S',
  },
  'i6aIkXWRmEY': {
    title: "Top Labelling machine for microspore plastic part",
    description: "Ever wondered how the perfect label adheres to the plastic core of your favorite micropore tape? Join us behind the scenes at Auraplex as we reveal the preci...",
    uploadDate: '2025-03-06T00:45:38-08:00',
    duration: 'PT53S',
  },
  '4xqy99kqPtM': {
    title: "Semi Auto Tape Sealing Machine",
    description: "Introducing the Auraplex Semi Auto Tape Sealing Machine! Effortlessly seal your round packaging with speed and precision. Our user-friendly machine strea...",
    uploadDate: '2024-12-28T07:29:51-08:00',
    duration: 'PT1M6S',
  },
  '_8JYeH4IO_4': {
    title: "Flexy Labelling Machine Auraplex",
    description: "The Auraplex Flexy Applicator is a versatile dispensing tool, designed to enhance precision and control when applying various products from bottles. Its key ...",
    uploadDate: '2025-05-24T08:00:52-07:00',
    duration: 'PT1M16S',
  },
  'HchhooSToQk': {
    title: "Boost Your Brand with Custom, High-Quality Labels with CUSTOM FLEXCY LABELLING MACHINE",
    description: "Boost Your Brand with Custom, High-Quality Labels with CUSTOM FLEXCY LABELLING MACHINE",
    uploadDate: '2023-01-22T23:09:18-08:00',
    duration: 'PT1M43S',
  },
  '8Cehh7ofyxo': {
    title: "Auraplex Print and Apply Labelling Solutions.",
    description: "Auraplex Sdn Bhd, a Malaysian-based manufacturer, has established itself as a significant provider of automated labelling and packaging machinery. Specializ...",
    uploadDate: '2025-08-22T16:42:53-07:00',
    duration: 'PT1M36S',
  },
  'dMqoSAOJDh8': {
    title: "How a Semi-Automatic Labeller Handles Odd-Shaped Bottles | Auraplex",
    description: "See how semi-automatic labelling works in three demos. A jar gets a wraparound label, an oval bottle gets separate labels on two sides, and a smaller bottle ...",
    uploadDate: '2026-12-15T04:00:24-08:00',
    duration: 'PT59S',
  },
  'VtdDNqeIm0g': {
    title: "Two-Sided Labelling for Asymmetrical Bottles | Auraplex",
    description: "Why does this bottle need a jig? See how an operator loads an asymmetrical detergent bottle into a custom jig and how the Auraplex-built machine applies both...",
    uploadDate: '2026-12-18T04:00:31-08:00',
    duration: 'PT41S',
  },
  'vG8tnCMUhOk': {
    title: "3D printing with Auraplex",
    description: "At Auraplex, we're passionate about pushing the boundaries of 3D printing technology. With years of experience and a commitment to innovation, we've successf...",
    uploadDate: '2024-12-17T22:28:08-08:00',
    duration: 'PT1M42S',
  },
  'PXU1bcNzo8w': {
    title: "High-Precision Bottom Labelling Machine | Even & Uneven Labels | Auraplex",
    description: "Discover the ultimate solution for industrial packaging with the Auraplex Bottom Labelling Machine. Designed for versatility and precision, this machine is e...",
    uploadDate: '2025-12-09T04:38:00-08:00',
    duration: 'PT2M56S',
  },
  'XzLN0K6QiqU': {
    title: "The Secret to Sleek, Bottom Labelling Machine",
    description: "Achieve a professional and clean look for your products with this bottom labeling machine. It ensures accurate label placement and high-speed application, op...",
    uploadDate: '2022-12-11T22:42:14-08:00',
    duration: 'PT1M28S',
  },
  'gJCWJMBeBao': {
    title: "Custom Labeling Machine for Irregular Shape Bottle",
    description: "One bottle. Labeled twice. Zero difference. Our custom one-side labeling machine uses a self-equalizing jig alignment device to handle irregular-shaped bot...",
    uploadDate: '2026-04-03T01:26:09-07:00',
    duration: 'PT1M25S',
  },
  'L04Kt0C-9YY': {
    title: "Smart Egg Tray Automation with Auraplex",
    description: "Smart Egg Tray Automation with AuraplexExperience a complete packaging solution with the Auraplex One Side Labelling Machine integrated with Thermal Transfer...",
    uploadDate: '2026-07-30T05:01:13-07:00',
    duration: 'PT1M11S',
  },
  '8-j_mDqEiMo': {
    title: "Flexible Egg Tray Labelling",
    description: "From 10-piece to 30-piece PET egg trays, the Auraplex One Side Labelling Machine delivers precise and consistent label application with adjustable horizontal...",
    uploadDate: '2026-06-10T22:00:57-07:00',
    duration: 'PT1M27S',
  },
  'Ajoa1grEQVc': {
    title: "Egg Labelling Machine",
    description: "Automate Your Packaging Line with Auraplex Labelling Solutions! Welcome to the official demonstration of the Auraplex Automatic Labelling Machine. Proudly de...",
    uploadDate: '2025-11-18T23:06:56-08:00',
    duration: 'PT2M4S',
  },
  'TuRzZXXXFoY': {
    title: "Front & Back labelling machine for personal care bottles",
    description: "Boost Your Personal Care Production with Auraplex! Introducing our High-Speed Front & Back Labelling Machine designed specifically for personal care bottle...",
    uploadDate: '2025-01-22T19:48:30-08:00',
    duration: 'PT1M46S',
  },
  '6mkj8wBDLGA': {
    title: "Custom-made 1 Side Labelling Machine",
    description: "This video showcases a custom-made one-side labelling machine designed to apply full wrap-around labels on both small and large oval-shaped metal cans. With a...",
    uploadDate: '2026-03-30T18:20:54-07:00',
    duration: 'PT1M48S',
  },
  'ohFWF2a2Tgs': {
    title: "Print and Apply Labelling machine come with TSC printer, plastic container, clam shell tray",
    description: "Witness the efficiency and precision of our Print and Apply Labeling machine, powered by a high-performance TSC printer! This system streamlines your labelin...",
    uploadDate: '2025-03-22T04:23:45-07:00',
    duration: 'PT1M14S',
  },
  't7b2HRduU0Q': {
    title: "Tamp Labelling Machine",
    description: "Auraplex, a leader in innovative labelling and packaging solutions, offers a robust lineup of tamp labelling machines engineered for speed, accuracy, and ver...",
    uploadDate: '2025-06-30T00:18:35-07:00',
    duration: 'PT3M43S',
  },
  '9iykMzcPV98': {
    title: "Labelling Made Easy, Our 3-Side Machine Handles Pulp Trays and Uneven Surfaces!",
    description: "Embracing Innovation with Side Labelling Machines. Step into the future of packaging automation with side labelling machines, where precision meets productiv...",
    uploadDate: '2024-04-09T03:35:21-07:00',
    duration: 'PT1M10S',
  },
  'kg2pScvzbEY': {
    title: "Unleash Nice packaging with our Top Labeling With Thermal Transfer Printer & Auto Feeder",
    description: "Unleash Nice packaging with our Top Labeling With Thermal Transfer Printer & Auto Feeder",
    uploadDate: '2022-05-11T21:24:08-07:00',
    duration: 'PT1M12S',
  },
  'wm7H5Pb1pD4': {
    title: "Top labelling machine with corner press device for boxes",
    description: "Level up your box packaging! See the Auraplex top labeling machine in action, featuring a precision corner press for perfect, secure labels every time. Wat...",
    uploadDate: '2025-02-27T02:52:17-08:00',
    duration: 'PT1M6S',
  },
  'B9kJFzhdYJI': {
    title: "How Do You Print Underneath a Moving Product? | CIJ Printing, Part 3",
    description: "Look beneath the conveyor to see how continuous inkjet (CIJ) prints a batch code on the base of a moving product. Then take a closer look at the finished cod...",
    uploadDate: '2026-11-19T04:00:25-08:00',
    duration: 'PT58S',
  },
  'WoZUDI-xsl8': {
    title: "Made Easy, Even a Child Could Do It!, Vertical Pneumatic Wrap Around Side Labelling Machine",
    description: "The Vertical Pneumatic Wrap Around Side Labelling Machine is a versatile solution for efficient and precise label application. This user-friendly machine is ...",
    uploadDate: '2022-06-22T21:40:32-07:00',
    duration: 'PT2M36S',
  },
  '5h_GR46ucXM': {
    title: "Orientation wrap around labelling",
    description: "Streamline your labelling process with orientation wrap-around labelling! This video showcases how this technique ensures accurate label placement, improves ...",
    uploadDate: '2025-01-08T02:14:13-08:00',
    duration: 'PT58S',
  },
  'zh139YpWApQ': {
    title: "Auraplex Double Side Labelling Machine for Hand Sanitizer",
    description: "See our high-speed double-sided labeling machine in action, perfectly applying labels to hand sanitizer bottles. This efficient and precise machine ensures c...",
    uploadDate: '2025-02-05T03:13:55-08:00',
    duration: 'PT1M20S',
  },
  'mpLEu7-W484': {
    title: "2 Side Labelling Machine",
    description: "Introducing Auraplex's High-Speed 2-Side Labelling Machines! Effortless & Efficient, Our advanced machines precisely apply labels to both sides of your p...",
    uploadDate: '2025-01-01T23:17:33-08:00',
    duration: 'PT58S',
  },
  'YsuxWY9NVfA': {
    title: "Auraplex Double Side Labelling Machine for Hand Sanitizer",
    description: "Transform your product packaging with our crystal-clear, one-sided transparent labels! See how easy it is to apply these sleek labels and give your products...",
    uploadDate: '2025-02-19T03:06:00-08:00',
    duration: 'PT1M27S',
  },
  'jLNbumUR1FQ': {
    title: "Mind-Blowing Labeling Speed and Accuracy, Smart Rectangular Labelling Machine AR-SML-300",
    description: "The AR-SML-300 is an industrial label applicator for entry level applications. The unique modular design and easy to use manual control interface make set up...",
    uploadDate: '2022-04-29T03:15:08-07:00',
    duration: 'PT1M15S',
  },
  '9Pq228iRtiM': {
    title: "Bottle Hard to be labeled??, just use our Wrap Around Labelling Machine",
    description: "Welcome to our YouTube channel. The video is Embrace the Future of Labelling Machines. In a world where time is money and accuracy is paramount, labelling ma...",
    uploadDate: '2024-04-09T03:26:32-07:00',
    duration: 'PT1M47S',
  },
  'x4tT150-Q6M': {
    title: "How Auraplex Built a Top Labelling Machine From Scratch | Full Process & Testing",
    description: "Watch the complete process of building a top labelling machine from zero. Our technicians assemble the label applicator, prepare and install the conveyor, com...",
    uploadDate: '2026-09-03T05:00:23-07:00',
    duration: 'PT1M15S',
  },
};
