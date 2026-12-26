/**
 * Landing pages for the types of labelling machine buyers search for, at
 * /[locale]/products/labelling-machines/[type]. Everything a visitor reads on
 * them (and the "by type" block on the hub page) is in this file, so the
 * section is self-contained; machine names and photos come from the catalogue,
 * guide titles from lib/guides.ts.
 *
 * Facts about our machines may only repeat what the catalogue, the guides or
 * the services page already say. No speeds, sizes, prices or lead times until
 * the owner supplies them. tests/landing-pages.test.ts checks slugs, lengths
 * and that the three languages have the same structure.
 *
 * Malay and Chinese (MS, ZH below EN) have the same pages, sections, blocks and
 * number of questions as EN. Change a fact in one language, change it in all.
 */
import type { GuideLocale } from './guides';
import type { Machine } from './catalog';
import { builtInLabellingType, LANDING_LABELLING_TYPE, labellingTypeOf } from './labelling-groups';

export type LandingLocale = GuideLocale;

/**
 * Text may hold `**bold**` and `[label](/path)`. Write paths without the
 * language prefix; the page adds it.
 */
export type LandingBlock =
  | { type: 'p'; text: string }
  | { type: 'ul' | 'ol'; items: string[] }
  /** One entry per machine: the page prints its catalogue name as a link, then `text`. */
  | { type: 'machines'; items: { slug: string; text: string }[] };

export type LandingSection = { h2: string; body: LandingBlock[] };

/** Plain text only: the same words go into the FAQPage markup. */
export type LandingFaq = { q: string; a: string };

export type LandingPageText = {
  /** Google title. At most 60 characters (Chinese 30), brand included. */
  metaTitle: string;
  /** Google description. At most 155 characters (Chinese 75). */
  metaDescription: string;
  /** Short name for the breadcrumb and for links to this page. */
  name: string;
  /** One line under `name` on the hub page: what this type labels. */
  card: string;
  h1: string;
  /** Opening paragraphs, plain text. */
  intro: string[];
  /** Heading above the machine photos. */
  machinesHeading: string;
  sections: LandingSection[];
  faq: LandingFaq[];
  /** Text already typed in the WhatsApp chat when the visitor opens it. */
  whatsappMsg: string;
};

/** Labels shared by all landing pages, and the hub's "by type" block. */
export type LandingUi = {
  breadcrumbLabel: string;
  eyebrow: string;
  viewMachine: string;
  faqEyebrow: string;
  faqHeading: string;
  guidesHeading: string;
  otherTypesHeading: string;
  allMachines: string;
  quote: string;
  whatsapp: string;
  ctaHeading: string;
  ctaBody: string;
  hubHeading: string;
  hubBody: string;
};

/** The pages, in the order they are listed on the hub. */
export const LANDING_PAGES = [
  {
    slug: 'round-bottle',
    machines: [
      'semi-auto-round-bottle-labelling-machine',
      'semi-auto-wrap-around-labelling-machine',
      'vertical-wrap-around-labelling-machine',
      'two-in-one-wrap-around-side-labelling-machine',
      'body-neck-labelling-machine',
    ],
    guides: [
      'what-is-a-wrap-around-labelling-machine',
      'automatic-vs-semi-automatic-labelling-machine',
      'how-to-choose-a-labelling-machine',
    ],
  },
  {
    slug: 'top-flat-surface',
    machines: [
      'top-labelling-machine',
      'standard-top-labelling-machine',
      'flat-labelling-machine',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
    ],
    guides: [
      'what-is-a-top-labelling-machine',
      'what-is-a-labelling-machine',
      'how-to-choose-a-labelling-machine',
    ],
  },
  {
    slug: 'double-side',
    machines: [
      'two-side-labelling-machine',
      'front-back-labelling-machine',
      'three-side-labelling-machine',
      'semi-auto-wrap-around-labelling-machine',
    ],
    guides: [
      'what-is-a-two-side-labelling-machine',
      'automatic-vs-semi-automatic-labelling-machine',
      'how-to-choose-a-labelling-machine',
    ],
  },
  {
    slug: 'print-and-apply',
    machines: [
      'print-apply-top-labelling-machine',
      'print-apply-labeller',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2',
    ],
    guides: [
      'what-is-a-top-labelling-machine',
      'labelling-machine-vs-label-applicator',
      'how-to-choose-a-labelling-machine',
    ],
  },
  {
    slug: 'security-seal',
    machines: [
      'top-labelling-machine-with-corner-press-device',
      'two-side-labelling-machine-with-corner-press',
      'standard-top-labelling-machine',
    ],
    guides: [
      'what-is-a-top-labelling-machine',
      'what-is-a-two-side-labelling-machine',
      'how-to-choose-a-labelling-machine',
    ],
  },
  {
    slug: 'custom',
    machines: [
      'customized-top-labelling-machine',
      'custom-top-labelling-machine-with-checking-system',
      'one-side-wrap-around-side-labelling-machine',
      'customized-bottom-labelling-machine',
      'egg-tray-labelling-machine',
      'flexy-applicator',
    ],
    guides: [
      'how-to-choose-a-labelling-machine',
      'labelling-machine-vs-label-applicator',
      'what-is-a-bottom-labelling-machine',
    ],
  },
] as const satisfies readonly { slug: string; machines: readonly string[]; guides: readonly string[] }[];

/**
 * Photo for the machine cards on these pages, where the catalogue cover is the
 * same picture as another machine's. Used only while the photo is still in that
 * machine's own gallery.
 */
export const LANDING_CARD_IMAGE: Record<string, string> = {
  'flat-labelling-machine': '/products/Flat_Labelling_Machine_0.webp',
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2':
    '/products/Top_Labelling_Machine_with_Thermal_Transfer_Printer_Auto_Feeder_v2_2.webp',
};

export type LandingSlug = (typeof LANDING_PAGES)[number]['slug'];

/**
 * Labelling machines added in the content admin that belong on this page: their
 * machine type matches it (no type counts as 'special', as on the hub) and the
 * page doesn't already list them. Built-in machines stay on the pages chosen
 * for them above, whatever type the admin holds for them.
 */
export function addedLandingMachines<M extends Pick<Machine, 'slug' | 'category' | 'labellingType'>>(
  page: { slug: LandingSlug; machines: readonly string[] },
  machines: readonly M[],
): M[] {
  // security-seal cuts across types, so it lists only its own machines.
  const type = LANDING_LABELLING_TYPE[page.slug];
  if (!type) return [];
  return machines.filter(
    (m) =>
      m.category === 'labelling' &&
      !builtInLabellingType(m.slug) &&
      !page.machines.includes(m.slug) &&
      labellingTypeOf(m) === type,
  );
}

export type LandingLocaleText = { ui: LandingUi; pages: Record<LandingSlug, LandingPageText> };

const EN: LandingLocaleText = {
  ui: {
    breadcrumbLabel: 'Breadcrumb',
    eyebrow: 'Built in Seri Kembangan, Selangor',
    viewMachine: 'View machine',
    faqEyebrow: 'FAQ',
    faqHeading: 'Common questions',
    guidesHeading: 'Related guides',
    otherTypesHeading: 'Other types of labelling machine',
    allMachines: 'See all labelling machines',
    quote: 'Get a quote',
    whatsapp: 'WhatsApp',
    ctaHeading: 'Show us what you need to label',
    ctaBody:
      'Send photos of your product and label, or bring samples to our factory in Seri Kembangan. We will tell you which machine fits and what it would cost.',
    hubHeading: 'Find a machine by type',
    hubBody: 'Each page explains what the type can label and how our machines of that type differ.',
  },
  pages: {
    'round-bottle': {
      metaTitle: 'Round Bottle Labelling Machine Malaysia | Auraplex',
      metaDescription:
        'Wrap-around labelling machines for round bottles, jars and cans, built in Selangor. Compare five models and see what to send us for a quote.',
      name: 'Round bottle & wrap-around',
      card: 'Labels that go around bottles, jars, cans and tubes.',
      h1: 'Round bottle labelling machines in Malaysia',
      intro: [
        'A round bottle labelling machine wraps a self-adhesive label around a bottle, jar or can while the container turns. Auraplex designs and builds these machines in Seri Kembangan, Selangor, in semi-automatic and automatic versions.',
        'Below are the five machines we use for this work, how they differ, and what we need from you to recommend one.',
      ],
      machinesHeading: 'Our round bottle and wrap-around machines',
      sections: [
        {
          h2: 'What a wrap-around labeller can label',
          body: [
            {
              type: 'p',
              text: 'Anything that rolls evenly is a good candidate: round bottles, jars, cans, tubes and other cylindrical containers. They are used for food and drinks, cosmetics, pharmaceuticals, personal care and chemical products.',
            },
            {
              type: 'p',
              text: 'The label can go all the way around or cover part of the way, like a separate front panel on a round jar. The part of the bottle under the label should be straight from top to bottom. On a tapered bottle a straight label drifts up or down as it wraps, so tell us if yours narrows; the label may need to be cut on a curve.',
            },
          ],
        },
        {
          h2: 'How it works',
          body: [
            {
              type: 'ol',
              items: [
                'The bottle is placed in the machine, by an operator on a semi-automatic model or by the conveyor on an automatic one.',
                'A sensor detects the bottle and the machine starts to feed a label off its backing paper.',
                'The bottle turns against the label, which is pressed on as it goes round.',
                'The labelled bottle is taken out or moves on to the next step of the line.',
              ],
            },
          ],
        },
        {
          h2: 'Which of our machines to choose',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'semi-auto-round-bottle-labelling-machine',
                  text: 'For one job: a wrap-around label on a round container. The simplest choice when an operator loads each bottle and everything you sell is round.',
                },
                {
                  slug: 'semi-auto-wrap-around-labelling-machine',
                  text: 'For a mixed range. It wraps round bottles and jars, and also puts separate front and back labels on oval and asymmetrical bottles, held in a custom jig.',
                },
                {
                  slug: 'vertical-wrap-around-labelling-machine',
                  text: 'Another semi-automatic machine for wrap-around labels on round bottles. Ask us to compare it with the round bottle model using your container.',
                },
                {
                  slug: 'two-in-one-wrap-around-side-labelling-machine',
                  text: 'For round bottles and flat-sided containers on the same machine. It can turn each product to the same position first, so the label always lands at the same point.',
                },
                {
                  slug: 'body-neck-labelling-machine',
                  text: 'For round bottles with a tapered neck that carry two labels, one on the body and one on the neck.',
                },
              ],
            },
            {
              type: 'p',
              text: 'If you are deciding between hand-loading and a conveyor, read [automatic vs semi-automatic labelling machines](/guides/automatic-vs-semi-automatic-labelling-machine). Bottles with flat front and back panels are covered on the [double side labelling page](/products/labelling-machines/double-side).',
            },
          ],
        },
        {
          h2: 'What to send us for a quote',
          body: [
            {
              type: 'ul',
              items: [
                'The diameter and height of every bottle you plan to run, or a few empty samples.',
                'The label width and length, and a sample roll if you have one.',
                'How many bottles you label in an hour or a day.',
                'Whether the label must line up with a handle, a cap or printing on the bottle.',
                'Whether you also need a batch number or expiry date.',
              ],
            },
            {
              type: 'p',
              text: 'We can run a labelling test on your own bottle before you decide.',
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Can one machine label different bottle sizes?',
          a: 'Yes, within the range it is set up for. The operator adjusts the machine to the new bottle and changes the label roll. Tell us all the sizes you run now and any you plan to add, so that we set the machine up for the full range.',
        },
        {
          q: 'Will the two ends of the label meet neatly?',
          a: 'They will if the bottle is straight, stands square and the label is cut to the right length. A label slightly longer than the distance around the bottle overlaps at the seam, and a shorter one leaves a gap. Most people choose a small overlap. We check this with your label during the test.',
        },
        {
          q: 'Can the machine print the batch number or expiry date?',
          a: 'Yes. A coding or printing unit can be added to a wrap-around machine. Tell us what has to be printed and where it sits on the label.',
        },
        {
          q: 'Can I label wet or cold bottles?',
          a: 'Water and condensation stop most self-adhesive labels from sticking. Dry the bottles before labelling, or label them before they are chilled. If that is not possible, tell us and ask your label printer about an adhesive for damp surfaces.',
        },
        {
          q: 'How much does a round bottle labelling machine cost?',
          a: 'We quote each machine for the job. The price depends on whether it is semi-automatic or automatic, how many bottle sizes it must handle, and extras such as date printing or lining the label up with the bottle. Send us the details and we will give you a written price.',
        },
      ],
      whatsappMsg: 'Hi Auraplex, I am looking for a round bottle labelling machine.',
    },

    'top-flat-surface': {
      metaTitle: 'Top & Flat Surface Labelling Machine Malaysia | Auraplex',
      metaDescription:
        'Labelling machines for the top of boxes, cartons, lids, trays and pouches, built in Selangor. See how four of our top labellers differ and get a quote.',
      name: 'Top & flat surface',
      card: 'Labels on top of boxes, cartons, lids, trays and pouches.',
      h1: 'Top and flat surface labelling machines in Malaysia',
      intro: [
        'A top labelling machine puts a self-adhesive label on the upper face of a product as it passes underneath on a conveyor. It is the usual choice for boxes, cartons, lids, trays and pouches.',
        'Auraplex builds top labellers in Seri Kembangan, Selangor, from a standard machine for unit boxes to a version that feeds the products and prints each label.',
      ],
      machinesHeading: 'Our top and flat surface machines',
      sections: [
        {
          h2: 'What a top labeller can label',
          body: [
            {
              type: 'ul',
              items: [
                '**Boxes and cartons:** product labels, barcodes and shipping marks on the top panel.',
                '**Lids and tubs:** round or square lids, such as ice-cream lids and food containers.',
                '**Trays:** labels on the film or lid of a packed tray.',
                '**Pouches and plastic bags:** labels on filled or empty packs that can lie flat.',
              ],
            },
            {
              type: 'p',
              text: 'The label needs one flat area slightly larger than itself. Raised edges, seams and handles inside that area cause creases. A filled pouch can be labelled if its contents settle into an even layer, so please send us filled samples as well as empty ones.',
            },
          ],
        },
        {
          h2: 'How it works',
          body: [
            {
              type: 'p',
              text: 'Products travel along the conveyor with a gap between them. A sensor sees the front edge of each one and starts the label. The backing paper is pulled around a sharp edge, the label peels away from it and meets the moving product, and it is wiped down flat so that no air is trapped underneath.',
            },
            {
              type: 'p',
              text: 'Two things keep labels straight: guides that hold the product square on the belt, and a label that moves at the same pace as the product. Both are set when we install the machine and adjusted when you change products.',
            },
          ],
        },
        {
          h2: 'Which of our machines to choose',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'top-labelling-machine',
                  text: 'For the flat top of unit boxes and corrugated cartons. Start here if boxes are your main product.',
                },
                {
                  slug: 'standard-top-labelling-machine',
                  text: 'For small packs: unit boxes, ice-cream lids and pouches, including hologram labels.',
                },
                {
                  slug: 'flat-labelling-machine',
                  text: 'For a mix of flat products. It labels boxes, cartons, lids, pouches and trays, wiping the label down as the product travels along the conveyor.',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
                  text: 'For stacks of flat packs that also need a date. The feeder separates the products and sends them through one at a time, and the printer adds the batch number and date before the label goes on.',
                },
              ],
            },
            {
              type: 'p',
              text: 'If every label carries different data, see [print and apply machines](/products/labelling-machines/print-and-apply). If the label has to fold over the edge of a box, see [security seal machines](/products/labelling-machines/security-seal). For an uneven top, see [custom machines](/products/labelling-machines/custom).',
            },
          ],
        },
        {
          h2: 'What to send us for a quote',
          body: [
            {
              type: 'ul',
              items: [
                'The length, width and height of the smallest and largest product.',
                'The label size, and a photo showing where it goes.',
                'Your target output, in pieces per hour or per day.',
                'Whether products are loaded by hand or arrive on an existing conveyor.',
                'Any printing needed on the label: date, batch number or barcode.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'What is the difference between a top labelling machine and a flat labelling machine?',
          a: 'Very little. Both put a label on a flat surface that faces up, and suppliers use the two names for the same kind of machine. In our range, the Top Labelling Machine is aimed at boxes and cartons, and the Flat Labelling Machine covers a wider mix that includes lids, pouches and trays.',
        },
        {
          q: 'Can it label pouches without wrinkles?',
          a: 'Usually, as long as the pouch lies flat and the contents are spread evenly. Loose air and lumps under the label cause wrinkles. We suggest testing with filled pouches from your own production.',
        },
        {
          q: 'Can a top labeller be added to my existing line?',
          a: 'Yes. A top labelling machine can be integrated with conveyors, date printers and other equipment. If you already have a conveyor in the right place, a label applicator on its own may be enough.',
        },
        {
          q: 'Can the same machine label the top and the bottom?',
          a: 'Top and bottom labels need separate label heads. We also build bottom labelling machines, so tell us if your product needs both and we will propose a layout.',
        },
      ],
      whatsappMsg: 'Hi Auraplex, I am looking for a top labelling machine for a flat product.',
    },

    'double-side': {
      metaTitle: 'Double-Sided Bottle Labelling Machine Malaysia | Auraplex',
      metaDescription:
        'Front and back labelling machines for bottles, jars, jerry cans and boxes, built in Selangor. Compare two-side, three-side and semi-auto models.',
      name: 'Double side & front-back',
      card: 'Separate front and back labels on bottles and containers.',
      h1: 'Double side labelling machines for front and back labels',
      intro: [
        'A double side labelling machine applies two separate labels, one to the front and one to the back of the same container. It suits oval, square and flat-sided bottles, where one label cannot wrap all the way around.',
        'Auraplex builds two-side, front-and-back and three-side labellers in Seri Kembangan, Selangor, plus a semi-automatic machine that does the same job for smaller runs.',
      ],
      machinesHeading: 'Our two-side and front-back machines',
      sections: [
        {
          h2: 'What a double side labeller can label',
          body: [
            {
              type: 'p',
              text: 'Typical products are hand sanitiser, personal care and detergent bottles, jars, cans, jerry cans and boxes. The front label carries the brand and the back label carries ingredients, instructions or regulatory text.',
            },
            {
              type: 'p',
              text: 'Each side needs a panel that is flat, or curved in one direction only. A label cannot lie smoothly on a surface that curves both ways, like the shoulder of a bottle, so keep the label inside the flat part of the panel.',
            },
          ],
        },
        {
          h2: 'How it works',
          body: [
            { type: 'p', text: 'On an automatic machine:' },
            {
              type: 'ol',
              items: [
                'The containers are spaced apart so that they reach the label heads one at a time.',
                'Guides hold each container upright and square to the heads.',
                'A sensor detects the container and the machine applies a label to each side.',
                'The labels are pressed down as the container moves on.',
              ],
            },
            {
              type: 'p',
              text: 'Because both labels go on in one pass, their height and spacing stay consistent from one bottle to the next. When labels are applied by hand, front and back often end up at different heights.',
            },
          ],
        },
        {
          h2: 'Which of our machines to choose',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'two-side-labelling-machine',
                  text: 'The general choice for bottles, jars, cans and boxes. It labels both sides in one pass, and the label heads, speed and layout are matched to your line.',
                },
                {
                  slug: 'front-back-labelling-machine',
                  text: 'For oval and rectangular containers with one label on the front and one on the back.',
                },
                {
                  slug: 'three-side-labelling-machine',
                  text: 'For square and rectangular containers with a label that covers three sides.',
                },
                {
                  slug: 'semi-auto-wrap-around-labelling-machine',
                  text: 'For smaller runs and odd shapes. An operator loads each bottle into a jig, and the machine applies the front and back labels. It also wraps round bottles.',
                },
              ],
            },
            {
              type: 'p',
              text: 'If all your bottles are round, a [wrap-around machine](/products/labelling-machines/round-bottle) is simpler, because one label can carry both the front and back text.',
            },
          ],
        },
        {
          h2: 'What to send us for a quote',
          body: [
            {
              type: 'ul',
              items: [
                'Two or three samples of each bottle, with caps on if you label after capping.',
                'The size of the front and back labels, and samples if they are printed.',
                'Where each label sits, measured from the base of the bottle.',
                'Your target output, and whether the bottles come from a filling or capping machine.',
                'Whether you need a date code, or a check that both labels are present.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Can the front and back labels be different sizes?',
          a: 'Usually, yes. On a conveyor machine with a label head on each side, the two labels can differ in size and shape. We need both sizes to set up the machine.',
        },
        {
          q: 'Can a double side machine also label round bottles?',
          a: 'It can place labels on a round bottle if the machine is set up for it, but a wrap-around machine is usually the better tool. If you run both round and flat-sided containers, look at our two-in-one wrap-around and side labelling machine.',
        },
        {
          q: 'My bottle is not symmetrical. Can it still be labelled?',
          a: 'Usually. A bottle that leans or does not stand square is held in a jig made for its shape while the labels go on. Send us a sample so that we can check it.',
        },
        {
          q: 'Do I need a fully automatic machine?',
          a: 'It depends on volume. A semi-automatic machine needs an operator to load each bottle and suits small to medium runs. An automatic machine runs with little operator input and can be connected to filling and capping machines.',
        },
      ],
      whatsappMsg: 'Hi Auraplex, I am looking for a machine that labels the front and back of my product.',
    },

    'print-and-apply': {
      metaTitle: 'Print and Apply Labelling Machine Malaysia | Auraplex',
      metaDescription:
        'Print batch numbers, dates and barcodes on each label and apply it in the same pass. Four print and apply machines built in Selangor, Malaysia.',
      name: 'Print & apply',
      card: 'Prints dates, batch numbers or barcodes, then applies the label.',
      h1: 'Print and apply labelling machines in Malaysia',
      intro: [
        'A print and apply labelling machine prints each label just before it goes on the product. Use one when the information changes from batch to batch or from pack to pack, such as dates, batch numbers and barcodes.',
        'Auraplex builds these machines in Seri Kembangan, Selangor, for food, beverage, pharmaceutical, cosmetic and logistics lines.',
      ],
      machinesHeading: 'Our print and apply machines',
      sections: [
        {
          h2: 'When print and apply makes sense',
          body: [
            {
              type: 'p',
              text: 'If your label never changes, buy it ready printed and use an ordinary labeller. Printing on the line is worth paying for when:',
            },
            {
              type: 'ul',
              items: [
                'every batch needs its own number, production date or expiry date;',
                'each carton needs its own barcode or shipping details;',
                'many products share one blank label, and stocking a printed roll for each would be wasteful;',
                'staff now print labels at a desk and stick them on by hand.',
              ],
            },
          ],
        },
        {
          h2: 'How it works',
          body: [
            {
              type: 'p',
              text: 'The printer receives the data and prints a label. The label peels off its backing and is put on the product, either wiped on as the product passes or pressed on by a pad. The pad method is called tamp: the pad holds the label, moves to the product and presses it down.',
            },
            {
              type: 'p',
              text: 'Many of these machines use thermal transfer printing, where heat moves ink from a ribbon to the label. The ribbon has to suit the label material, and it is a running cost along with the labels. The print on a thermal transfer label generally lasts longer than on direct thermal paper, which darkens with heat and light.',
            },
          ],
        },
        {
          h2: 'Which of our machines to choose',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'print-apply-top-labelling-machine',
                  text: 'Prints batch numbers, dates or barcodes and applies the label to the top of the product in the same pass. The general choice for packs and boxes on a conveyor.',
                },
                {
                  slug: 'print-apply-labeller',
                  text: 'Built around a TSC printer, with a pneumatic or servo tamp pad. The pad presses labels onto plastic containers, clamshell trays and punnets.',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
                  text: 'Adds an automatic feeder that separates the products and sends them through one at a time. The printer adds the batch number and date to each label.',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2',
                  text: 'The updated version of the machine above, which feeds, codes and top-labels in one continuous pass. Ask us how the two compare for your product.',
                },
              ],
            },
            {
              type: 'p',
              text: 'If the label is already printed and nothing changes between batches, see [top and flat surface machines](/products/labelling-machines/top-flat-surface).',
            },
          ],
        },
        {
          h2: 'What to send us for a quote',
          body: [
            {
              type: 'ul',
              items: [
                'A sample label or drawing, with the changing fields marked.',
                'Where the data comes from: typed in per batch, a spreadsheet, or your own software.',
                'The product size, and the face the label goes on.',
                'Your target output and the space available on the line.',
                'The name of your current printer, if you want to keep the same labels and ribbon.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'What is the difference between print and apply and a normal labelling machine?',
          a: 'A normal labelling machine applies labels that were printed earlier. A print and apply machine has a printer built in and prints each label moments before applying it, so the content can change from one product to the next.',
        },
        {
          q: 'Can it add only a date to a label that is already printed?',
          a: 'Yes. A common setup is a colour label printed by your supplier with a blank area, where the machine adds the batch number and date. Leave a clear space for it when you design the label.',
        },
        {
          q: 'Can it print barcodes and QR codes?',
          a: 'It can print barcodes and other variable data, and QR code systems can be added. For a code that has to be scanned later, send us its size and contents so that we can test how well it reads.',
        },
        {
          q: 'Can it get data from our own system?',
          a: 'That depends on your software and the printer. Tell us which program holds the data and in what format it can save it. We will confirm what is possible before you order.',
        },
      ],
      whatsappMsg: 'Hi Auraplex, I am looking for a print and apply labelling machine.',
    },

    'security-seal': {
      metaTitle: 'Security Seal & Hologram Labelling Machine | Auraplex',
      metaDescription:
        'Machines that press security seals over box corners and apply hologram labels to unit boxes. Built in Selangor, serviced across Malaysia.',
      name: 'Security seal & hologram',
      card: 'Seals pressed over a box corner, and hologram labels.',
      h1: 'Security seal and hologram labelling machines',
      intro: [
        'A security seal shows whether a box has been opened. The label sits across the edge of the flap, so the box cannot be opened without tearing or lifting it. Hologram labels do another job: they help buyers tell a real product from a copy.',
        'Auraplex builds machines for both in Seri Kembangan, Selangor. Two of them have a corner-press device that folds the label over the edge of the box and presses it down.',
      ],
      machinesHeading: 'Our corner seal and hologram machines',
      sections: [
        {
          h2: 'What these machines label',
          body: [
            {
              type: 'ul',
              items: [
                '**Unit boxes:** a seal over the closing flap, on one corner or on the front edge.',
                '**Corrugated cartons:** a corner label on the front side, pressed around the corner.',
                '**Flat packs that need a hologram:** a small label on the top face, with no folding.',
              ],
            },
            {
              type: 'p',
              text: 'Boxes should be closed and square before they reach the machine. A flap that springs open pulls at the seal before the adhesive has set, so tell us how your boxes are closed.',
            },
          ],
        },
        {
          h2: 'How a corner press works',
          body: [
            {
              type: 'ol',
              items: [
                'A sensor detects the box and the machine applies the label with part of it hanging over the edge.',
                'The corner-press device folds the loose part down against the side of the box.',
                'It presses the label along both faces so that the fold is tight and the ends do not lift.',
              ],
            },
            {
              type: 'p',
              text: 'By hand, the fold is the slow part, and it is hard to place every seal at the same point. The machine repeats the same position on every box, which also makes a missing or disturbed seal easier to notice.',
            },
          ],
        },
        {
          h2: 'Which of our machines to choose',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'top-labelling-machine-with-corner-press-device',
                  text: 'Starts the label on the top of the box and presses it over a corner. Made for anti-counterfeit security labels.',
                },
                {
                  slug: 'two-side-labelling-machine-with-corner-press',
                  text: 'Applies a corner label on the front side of a unit box or corrugated carton and presses it around the corner.',
                },
                {
                  slug: 'standard-top-labelling-machine',
                  text: 'For hologram labels that lie flat on top of a unit box. It has no corner press, so choose it when the label does not have to fold.',
                },
              ],
            },
            {
              type: 'p',
              text: 'For ordinary product labels on boxes and cartons, see [top and flat surface machines](/products/labelling-machines/top-flat-surface).',
            },
          ],
        },
        {
          h2: 'Choosing the seal label',
          body: [
            {
              type: 'p',
              text: 'The machine places the seal, but the label material decides what happens when someone peels it. Some materials tear, and others leave a mark or pattern on the box. Ask your label supplier which type suits your carton, and test it on the real carton finish, because varnish and lamination change how well the adhesive holds.',
            },
          ],
        },
        {
          h2: 'What to send us for a quote',
          body: [
            {
              type: 'ul',
              items: [
                'Several closed boxes of each size, empty or filled.',
                'The seal or hologram label, on a roll if possible.',
                'A photo or sketch showing which edge the seal covers and how far it reaches on each side.',
                'The number of seals per box, and your target output.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Can the machine seal both ends of a box?',
          a: 'It can be considered, but it changes the layout, because each seal needs its own label head or a second pass. Tell us how many seals each box needs and we will propose a setup.',
        },
        {
          q: 'Can it apply transparent seals?',
          a: 'Clear labels can be applied, but some label sensors cannot see them on clear backing paper. Send us the roll before we quote, so that the right sensor is included.',
        },
        {
          q: 'Which seal or hologram labels should we send you?',
          a: 'The ones you plan to use. Security and hologram labels normally come from a label printer or from the body that issues them. Send us a roll with your boxes so that we can test the two together.',
        },
        {
          q: 'Can the machine check that a seal is present?',
          a: 'Inspection and reject systems can be built into our labelling machines. Tell us what counts as a fault, for example a missing or crooked seal, so that we can include the right check in the quote.',
        },
      ],
      whatsappMsg: 'Hi Auraplex, I am looking for a machine to apply security seals or hologram labels.',
    },

    custom: {
      metaTitle: 'Custom Labelling Machines Built in Malaysia | Auraplex',
      metaDescription:
        'Custom labelling machines for odd shapes, uneven surfaces and existing lines, designed and built in Selangor. See examples and how a project runs.',
      name: 'Custom-built',
      card: 'Odd shapes, uneven surfaces and machines made to fit your line.',
      h1: 'Custom labelling machines, designed and built in Selangor',
      intro: [
        'Some products will not run on a standard labeller: the surface is uneven, or the bottle will not stand up straight. For those we design a machine around the product.',
        'Mechanical design, programming, wiring and assembly are done by our own team in Seri Kembangan, so you talk to the people who build your machine.',
      ],
      machinesHeading: 'Custom and adaptable machines from our catalogue',
      sections: [
        {
          h2: 'When you need a custom machine',
          body: [
            {
              type: 'ul',
              items: [
                'The product has an irregular shape and rocks, leans or rolls on a flat belt.',
                'The label goes somewhere unusual, such as the side of a tray.',
                'The labeller has to fit into a tight space between machines you already own.',
                'You need several steps in one machine, such as feeding, printing, labelling and checking.',
              ],
            },
            {
              type: 'p',
              text: 'Sometimes a full custom build is not needed. A jig that holds the product, or a different label position, can be enough to use a standard machine. We will say so if that is the case.',
            },
          ],
        },
        {
          h2: 'What each of these machines solves',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'customized-top-labelling-machine',
                  text: 'Labels the top of products with an uneven surface, on your production line.',
                },
                {
                  slug: 'custom-top-labelling-machine-with-checking-system',
                  text: 'For irregular bottles. A self-equalising jig keeps each bottle flat under the label head, and every labelled bottle is checked on the line.',
                },
                {
                  slug: 'one-side-wrap-around-side-labelling-machine',
                  text: 'Wraps labels around small and large oval metal cans. A custom jig positions each can, and another jig set is fitted for other sizes.',
                },
                {
                  slug: 'customized-bottom-labelling-machine',
                  text: 'Labels the underside of a pack, for example vegetable packaging.',
                },
                {
                  slug: 'egg-tray-labelling-machine',
                  text: 'Labels egg trays, and can be set up for different tray sizes.',
                },
                {
                  slug: 'flexy-applicator',
                  text: 'An adaptable applicator that we set up for different shapes and label positions. Consider it when you do not need a whole new machine.',
                },
              ],
            },
            {
              type: 'p',
              text: 'For labels on the underside of cartons, trays and pouches, see our [bottom labelling machine](/products/bottom-labelling-machine).',
            },
          ],
        },
        {
          h2: 'How a custom project runs',
          body: [
            {
              type: 'ol',
              items: [
                '**Discovery.** You show us the product, the label and the line. We agree the scope in writing.',
                '**Quote.** You get a fixed price and a lead time in writing.',
                '**Engineering.** You review the drawings before we start to build.',
                '**Build and test.** We assemble the machine in Seri Kembangan and run an acceptance test before it leaves.',
                '**Installation and training.** Our engineers set it up on your line and train your operators.',
              ],
            },
            {
              type: 'p',
              text: 'After that, spare parts and [service](/services) come from the same team.',
            },
          ],
        },
        {
          h2: 'What to send us for a quote',
          body: [
            {
              type: 'ul',
              items: [
                'Samples of the product in every size, including the most awkward one.',
                'The label, or its size and material.',
                'A short video of how the job is done today.',
                'Your target output, and the machines before and after the labeller.',
                'Floor space, and the power and compressed air available.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'How do I know whether I need a custom machine?',
          a: 'Send us a photo or a sample. If the product stands or lies steady and the label goes on a flat or round surface, a standard machine will usually do. If it does not, we look at a jig first and a custom machine second.',
        },
        {
          q: 'Can one custom machine handle several products?',
          a: 'Often, yes. Different shapes can share a machine if each has its own jig set. Show us the whole range at the start, because adding a very different product later can mean rebuilding part of the machine.',
        },
        {
          q: 'Can you connect it to our existing line?',
          a: 'Yes. We check your line layout, power and air supply first, then handle the mechanical installation, sensor wiring and control setup.',
        },
        {
          q: 'What does a custom labelling machine cost?',
          a: 'It depends on how the product has to be held, how many labels it needs, the output, and extras such as printing or inspection. We quote a fixed price once the scope is agreed in writing.',
        },
        {
          q: 'Can I see a machine before I order?',
          a: 'Yes. You can visit our factory in Seri Kembangan and bring a sample. We will run it on the closest applicator we have while you watch. Please arrange a time with us first.',
        },
      ],
      whatsappMsg: 'Hi Auraplex, I have a product that needs a custom labelling machine.',
    },
  },
};

/** Written for Malay readers, not word for word from EN. Same facts and structure. */
const MS: LandingLocaleText = {
  ui: {
    breadcrumbLabel: 'Laluan navigasi',
    eyebrow: 'Dibina di Seri Kembangan, Selangor',
    viewMachine: 'Lihat mesin',
    faqEyebrow: 'Soalan lazim',
    faqHeading: 'Soalan yang sering ditanya',
    guidesHeading: 'Panduan berkaitan',
    otherTypesHeading: 'Jenis mesin pelabel lain',
    allMachines: 'Lihat semua mesin pelabel',
    quote: 'Dapatkan sebut harga',
    whatsapp: 'WhatsApp',
    ctaHeading: 'Tunjukkan produk yang anda mahu label',
    ctaBody:
      'Hantar gambar produk dan label anda, atau bawa sampel ke kilang kami di Seri Kembangan. Kami akan beritahu mesin mana yang sesuai dan berapa harganya.',
    hubHeading: 'Cari mesin mengikut jenis',
    hubBody: 'Setiap halaman menerangkan produk yang boleh dilabel dan beza antara mesin kami bagi jenis itu.',
  },
  pages: {
    'round-bottle': {
      metaTitle: 'Mesin Pelabel Botol Bulat Malaysia | Auraplex',
      metaDescription:
        'Mesin pelabel balut keliling untuk botol bulat, balang dan tin, dibina di Selangor. Bandingkan lima model dan lihat maklumat untuk sebut harga.',
      name: 'Botol bulat & balut keliling',
      card: 'Label yang melilit botol, balang, tin dan tiub.',
      h1: 'Mesin pelabel botol bulat di Malaysia',
      intro: [
        'Mesin pelabel botol bulat memusingkan botol, balang atau tin sambil melilitkan label pelekat di sekelilingnya. Ada yang menyebutnya mesin label botol atau mesin pelabel balut keliling (wrap-around). Auraplex mereka bentuk dan membinanya di Seri Kembangan, Selangor, dalam versi separa automatik dan automatik.',
        'Di bawah ini ialah lima mesin kami untuk kerja ini, beza antara satu sama lain, dan maklumat yang kami perlukan untuk mencadangkan satu kepada anda.',
      ],
      machinesHeading: 'Mesin botol bulat dan balut keliling kami',
      sections: [
        {
          h2: 'Bekas yang boleh dilabel',
          body: [
            {
              type: 'p',
              text: 'Kalau bekas itu boleh bergolek dengan rata, biasanya ia sesuai: botol bulat, balang, tin, tiub dan bekas silinder lain. Mesin ini digunakan untuk makanan dan minuman, kosmetik, farmaseutikal, penjagaan diri dan bahan kimia.',
            },
            {
              type: 'p',
              text: 'Label boleh melilit penuh atau menutup sebahagian sahaja, contohnya panel depan pada balang bulat. Bahagian botol di bawah label perlu tegak lurus dari atas ke bawah. Pada botol yang tirus, label lurus akan lari ke atas atau ke bawah semasa dililit. Jadi, beritahu kami jika botol anda tirus; label itu mungkin perlu dipotong melengkung.',
            },
          ],
        },
        {
          h2: 'Cara mesin ini berfungsi',
          body: [
            {
              type: 'ol',
              items: [
                'Botol masuk ke mesin. Pada model separa automatik, operator yang meletakkannya; pada model automatik, konveyor yang membawanya.',
                'Sensor mengesan botol dan mesin mula mengeluarkan label daripada kertas belakangnya.',
                'Botol berpusing rapat pada label, dan label ditekan ke permukaan sepanjang pusingan itu.',
                'Botol yang siap dilabel dikeluarkan atau bergerak ke langkah seterusnya di barisan pengeluaran.',
              ],
            },
          ],
        },
        {
          h2: 'Mesin mana yang patut dipilih',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'semi-auto-round-bottle-labelling-machine',
                  text: 'Untuk satu kerja sahaja: label balut keliling pada bekas bulat. Pilihan paling mudah jika operator memasukkan botol satu demi satu dan semua produk anda bulat.',
                },
                {
                  slug: 'semi-auto-wrap-around-labelling-machine',
                  text: 'Untuk botol yang pelbagai bentuk. Selain melilit botol dan balang bulat, mesin ini menampal label depan dan belakang yang berasingan pada botol bujur dan botol tidak simetri, yang dipegang oleh jig tersuai.',
                },
                {
                  slug: 'vertical-wrap-around-labelling-machine',
                  text: 'Satu lagi mesin separa automatik untuk label balut keliling pada botol bulat. Minta kami bandingkannya dengan model botol bulat menggunakan bekas anda sendiri.',
                },
                {
                  slug: 'two-in-one-wrap-around-side-labelling-machine',
                  text: 'Untuk botol bulat dan bekas bersisi rata pada mesin yang sama. Mesin ini boleh memusingkan setiap produk ke kedudukan yang sama dahulu, supaya label sentiasa jatuh di tempat yang sama.',
                },
                {
                  slug: 'body-neck-labelling-machine',
                  text: 'Untuk botol bulat berleher tirus yang memakai dua label, satu di badan dan satu di leher.',
                },
              ],
            },
            {
              type: 'p',
              text: 'Masih menimbang antara memasukkan botol dengan tangan atau guna konveyor? Baca [mesin pelabel automatik vs separa automatik](/guides/automatic-vs-semi-automatic-labelling-machine). Untuk botol yang rata di depan dan belakang, lihat [mesin pelabel dua sisi](/products/labelling-machines/double-side).',
            },
          ],
        },
        {
          h2: 'Maklumat untuk sebut harga',
          body: [
            {
              type: 'ul',
              items: [
                'Diameter dan tinggi setiap botol yang akan dilabel, atau beberapa botol kosong sebagai sampel.',
                'Lebar dan panjang label, serta satu gulung sampel jika ada.',
                'Berapa botol anda label dalam sejam atau sehari.',
                'Sama ada label perlu sejajar dengan pemegang, penutup atau cetakan pada botol.',
                'Sama ada anda perlu mencetak nombor kelompok (batch) atau tarikh luput juga.',
              ],
            },
            {
              type: 'p',
              text: 'Kami boleh membuat ujian pelabelan pada botol anda sendiri sebelum anda membuat keputusan.',
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Bolehkah satu mesin melabel botol pelbagai saiz?',
          a: 'Boleh, selagi saiznya dalam julat yang disediakan untuk mesin itu. Operator melaraskan mesin mengikut botol baharu dan menukar gulungan label. Beritahu kami semua saiz yang anda guna sekarang dan yang mungkin ditambah nanti, supaya mesin disediakan untuk semuanya.',
        },
        {
          q: 'Adakah kedua-dua hujung label akan bertemu dengan kemas?',
          a: 'Ya, jika botol itu lurus, berdiri tegak dan label dipotong pada panjang yang betul. Label yang lebih panjang sedikit daripada lilitan botol akan bertindih di hujungnya, manakala label yang lebih pendek meninggalkan celah. Kebanyakan orang memilih sedikit pertindihan. Kami semak perkara ini dengan label anda semasa ujian.',
        },
        {
          q: 'Bolehkah mesin mencetak nombor kelompok atau tarikh luput?',
          a: 'Boleh. Unit pengekodan atau pencetak boleh ditambah pada mesin balut keliling. Beritahu kami apa yang perlu dicetak dan di mana letaknya pada label.',
        },
        {
          q: 'Bolehkah saya melabel botol yang basah atau sejuk?',
          a: 'Kebanyakan label pelekat tidak melekat pada permukaan yang basah atau berpeluh. Keringkan botol dahulu, atau tampal label sebelum botol disejukkan. Jika kedua-duanya tidak dapat dibuat, beritahu kami dan tanya pencetak label anda tentang pelekat untuk permukaan lembap.',
        },
        {
          q: 'Berapa harga mesin pelabel botol bulat?',
          a: 'Setiap mesin kami sebut harga mengikut kerjanya. Harga bergantung pada jenis separa automatik atau automatik, berapa saiz botol yang perlu dikendalikan, dan tambahan seperti pencetakan tarikh atau penjajaran label dengan botol. Hantar butirannya dan kami akan beri harga secara bertulis.',
        },
      ],
      whatsappMsg: 'Hai Auraplex, saya sedang mencari mesin pelabel botol bulat.',
    },

    'top-flat-surface': {
      metaTitle: 'Mesin Pelabel Atas & Permukaan Rata Malaysia | Auraplex',
      metaDescription:
        'Mesin pelabel untuk bahagian atas kotak, karton, penutup, dulang dan pek, dibina di Selangor. Lihat beza empat model kami dan dapatkan sebut harga.',
      name: 'Atas & permukaan rata',
      card: 'Label di atas kotak, karton, penutup, dulang dan pek.',
      h1: 'Mesin pelabel atas dan permukaan rata di Malaysia',
      intro: [
        'Mesin pelabel atas menampal label pelekat pada permukaan atas produk semasa produk itu lalu di bawahnya di atas konveyor. Inilah pilihan biasa untuk kotak, karton, penutup, dulang dan pek.',
        'Auraplex membina mesin pelabel atas di Seri Kembangan, Selangor, daripada model standard untuk kotak unit hinggalah model yang menyuap produk dan mencetak setiap label.',
      ],
      machinesHeading: 'Mesin pelabel atas dan rata kami',
      sections: [
        {
          h2: 'Produk yang boleh dilabel',
          body: [
            {
              type: 'ul',
              items: [
                '**Kotak dan karton:** label produk, kod bar dan tanda penghantaran di panel atas.',
                '**Penutup dan tub:** penutup bulat atau segi empat, seperti penutup aiskrim dan bekas makanan.',
                '**Dulang:** label pada filem atau penutup dulang yang sudah dibungkus.',
                '**Pek dan beg plastik:** label pada pek berisi atau kosong yang boleh dibaringkan rata.',
              ],
            },
            {
              type: 'p',
              text: 'Label memerlukan satu kawasan rata yang lebih besar sedikit daripada saiznya. Bibir timbul, garis kelim atau pemegang di kawasan itu akan membuat label berkedut. Pek yang berisi masih boleh dilabel jika isinya mendap menjadi lapisan yang sekata, jadi hantarlah sampel yang berisi dan juga yang kosong.',
            },
          ],
        },
        {
          h2: 'Cara mesin ini berfungsi',
          body: [
            {
              type: 'p',
              text: 'Produk bergerak di atas konveyor dengan jarak antara satu sama lain. Sensor mengesan tepi depan setiap produk lalu memulakan suapan label. Kertas belakang ditarik melepasi satu bucu tajam, label tertanggal daripadanya, menyentuh produk yang sedang bergerak, lalu disapu rata supaya tiada udara terperangkap di bawahnya.',
            },
            {
              type: 'p',
              text: 'Dua perkara memastikan label lurus: pemandu yang menahan produk supaya tidak senget di atas konveyor, dan label yang bergerak selaju produk. Kedua-duanya ditetapkan semasa kami memasang mesin dan dilaraskan apabila anda menukar produk.',
            },
          ],
        },
        {
          h2: 'Mesin mana yang patut dipilih',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'top-labelling-machine',
                  text: 'Untuk bahagian atas yang rata pada kotak unit dan karton beralun. Mula di sini jika kotak ialah produk utama anda.',
                },
                {
                  slug: 'standard-top-labelling-machine',
                  text: 'Untuk pek kecil: kotak unit, penutup aiskrim dan pek, termasuk label hologram.',
                },
                {
                  slug: 'flat-labelling-machine',
                  text: 'Untuk campuran produk rata. Mesin ini melabel kotak, karton, penutup, pek dan dulang, dan label disapu rata semasa produk bergerak di atas konveyor.',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
                  text: 'Untuk timbunan pek rata yang perlu tarikh juga. Penyuap memisahkan produk dan menghantarnya satu demi satu, kemudian pencetak menambah nombor kelompok dan tarikh sebelum label ditampal.',
                },
              ],
            },
            {
              type: 'p',
              text: 'Jika setiap label membawa data berbeza, lihat [mesin pelabel cetak dan tampal](/products/labelling-machines/print-and-apply). Jika label perlu dilipat melepasi tepi kotak, lihat [mesin seal keselamatan](/products/labelling-machines/security-seal). Untuk permukaan atas yang tidak rata, lihat [mesin tersuai](/products/labelling-machines/custom).',
            },
          ],
        },
        {
          h2: 'Maklumat untuk sebut harga',
          body: [
            {
              type: 'ul',
              items: [
                'Panjang, lebar dan tinggi produk yang paling kecil dan paling besar.',
                'Saiz label, dan gambar yang menunjukkan di mana ia ditampal.',
                'Sasaran pengeluaran anda, dalam unit sejam atau sehari.',
                'Sama ada produk dimasukkan dengan tangan atau datang dari konveyor sedia ada.',
                'Apa yang perlu dicetak pada label: tarikh, nombor kelompok atau kod bar.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Apakah beza mesin pelabel atas dengan mesin pelabel rata?',
          a: 'Hampir tiada. Kedua-duanya menampal label pada permukaan rata yang menghadap ke atas, dan pembekal menggunakan dua nama ini untuk mesin pelabel yang sama jenis. Dalam rangkaian kami, Mesin Pelabel Atas ditujukan untuk kotak dan karton, manakala Mesin Pelabel Rata meliputi lebih banyak jenis produk, termasuk penutup, pek dan dulang.',
        },
        {
          q: 'Bolehkah pek dilabel tanpa berkedut?',
          a: 'Biasanya boleh, asalkan pek itu terbaring rata dan isinya sekata. Kedutan berpunca daripada udara dan ketulan di bawah label. Kami sarankan ujian dengan pek berisi daripada pengeluaran anda sendiri.',
        },
        {
          q: 'Bolehkah mesin pelabel atas ditambah pada barisan sedia ada?',
          a: 'Boleh. Mesin ini boleh disambungkan dengan konveyor, pencetak tarikh dan peralatan lain. Jika anda sudah ada konveyor di tempat yang sesuai, aplikator label sahaja mungkin sudah cukup.',
        },
        {
          q: 'Bolehkah satu mesin melabel bahagian atas dan bawah?',
          a: 'Label atas dan bawah memerlukan kepala pelabel yang berasingan. Kami juga membina mesin pelabel bawah, jadi beritahu kami jika produk anda perlukan kedua-duanya dan kami akan cadangkan susun aturnya.',
        },
      ],
      whatsappMsg: 'Hai Auraplex, saya sedang mencari mesin pelabel atas untuk produk rata.',
    },

    'double-side': {
      metaTitle: 'Mesin Pelabel Botol Dua Sisi Malaysia | Auraplex',
      metaDescription:
        'Mesin pelabel depan dan belakang untuk botol, balang, tong jerry dan kotak, dibina di Selangor. Bandingkan model dua sisi, tiga sisi dan separa auto.',
      name: 'Dua sisi & depan-belakang',
      card: 'Label depan dan belakang yang berasingan pada botol dan bekas.',
      h1: 'Mesin pelabel dua sisi untuk label depan dan belakang',
      intro: [
        'Mesin pelabel dua sisi menampal dua label berasingan pada bekas yang sama, satu di depan dan satu di belakang. Ia sesuai untuk botol bujur, segi empat dan bersisi rata, iaitu botol yang tidak boleh dililit dengan satu label sahaja.',
        'Auraplex membina mesin pelabel dua sisi, depan dan belakang, serta tiga sisi di Seri Kembangan, Selangor. Ada juga mesin separa automatik yang membuat kerja yang sama untuk kuantiti lebih kecil.',
      ],
      machinesHeading: 'Mesin dua sisi dan depan-belakang kami',
      sections: [
        {
          h2: 'Bekas yang boleh dilabel',
          body: [
            {
              type: 'p',
              text: 'Produk yang biasa ialah botol pembersih tangan, penjagaan diri dan detergen, balang, tin, tong jerry dan kotak. Label depan membawa jenama; label belakang membawa ramuan, cara penggunaan atau maklumat yang diwajibkan peraturan.',
            },
            {
              type: 'p',
              text: 'Setiap sisi perlu ada panel yang rata, atau yang melengkung ke satu arah sahaja. Label tidak dapat melekat licin pada permukaan yang melengkung dua arah, seperti bahu botol. Jadi, pastikan saiz label kekal dalam bahagian panel yang rata.',
            },
          ],
        },
        {
          h2: 'Cara mesin ini berfungsi',
          body: [
            { type: 'p', text: 'Pada mesin automatik:' },
            {
              type: 'ol',
              items: [
                'Bekas dijarakkan supaya sampai ke kepala pelabel satu demi satu.',
                'Pemandu menahan setiap bekas supaya tegak dan selari dengan kepala pelabel.',
                'Sensor mengesan bekas, dan mesin menampal satu label di setiap sisi.',
                'Label ditekan rapat sambil bekas terus bergerak.',
              ],
            },
            {
              type: 'p',
              text: 'Oleh sebab kedua-dua label ditampal dalam satu laluan, tinggi dan jaraknya kekal sama dari botol ke botol. Apabila ditampal dengan tangan, label depan dan belakang sering tidak sama tinggi.',
            },
          ],
        },
        {
          h2: 'Mesin mana yang patut dipilih',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'two-side-labelling-machine',
                  text: 'Pilihan umum untuk botol, balang, tin dan kotak. Kedua-dua sisi dilabel dalam satu laluan, dan kepala pelabel, kelajuan serta susun aturnya disesuaikan dengan barisan anda.',
                },
                {
                  slug: 'front-back-labelling-machine',
                  text: 'Untuk bekas bujur dan segi empat tepat dengan satu label di depan dan satu di belakang.',
                },
                {
                  slug: 'three-side-labelling-machine',
                  text: 'Untuk bekas segi empat sama dan segi empat tepat dengan label yang meliputi tiga sisi.',
                },
                {
                  slug: 'semi-auto-wrap-around-labelling-machine',
                  text: 'Untuk kuantiti kecil dan bentuk yang pelik. Operator meletakkan setiap botol ke dalam jig, lalu mesin menampal label depan dan belakang. Mesin ini juga boleh melilit label pada botol bulat.',
                },
              ],
            },
            {
              type: 'p',
              text: 'Jika semua botol anda bulat, [mesin pelabel balut keliling](/products/labelling-machines/round-bottle) lebih mudah, kerana satu label sudah memuatkan teks depan dan belakang.',
            },
          ],
        },
        {
          h2: 'Maklumat untuk sebut harga',
          body: [
            {
              type: 'ul',
              items: [
                'Dua atau tiga sampel bagi setiap botol, dengan penutup jika anda melabel selepas botol ditutup.',
                'Saiz label depan dan belakang, serta sampelnya jika sudah dicetak.',
                'Kedudukan setiap label, diukur dari tapak botol.',
                'Sasaran pengeluaran anda, dan sama ada botol datang dari mesin pengisian atau mesin penutup.',
                'Sama ada anda perlukan kod tarikh, atau semakan bahawa kedua-dua label ada.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Bolehkah label depan dan belakang berlainan saiz?',
          a: 'Biasanya boleh. Pada mesin berkonveyor yang ada kepala pelabel di setiap sisi, saiz dan bentuk kedua-dua label boleh berbeza. Kami perlukan kedua-dua saiz untuk menyediakan mesin.',
        },
        {
          q: 'Bolehkah mesin dua sisi melabel botol bulat juga?',
          a: 'Boleh, jika mesin pelabel itu disediakan untuk botol bulat, tetapi mesin balut keliling biasanya lebih sesuai. Jika anda ada botol bulat dan bekas bersisi rata, lihat Mesin Pelabel Balut Keliling & Sisi 2 dalam 1 kami.',
        },
        {
          q: 'Botol saya tidak simetri. Masih boleh dilabel?',
          a: 'Biasanya boleh. Botol yang senget atau tidak berdiri tegak dipegang oleh jig yang dibuat mengikut bentuknya semasa label ditampal. Hantar satu sampel supaya kami boleh menyemaknya.',
        },
        {
          q: 'Perlukah saya mesin automatik sepenuhnya?',
          a: 'Bergantung pada kuantiti. Mesin separa automatik memerlukan operator untuk memasukkan setiap botol dan sesuai untuk kuantiti kecil hingga sederhana. Mesin automatik hanya memerlukan sedikit campur tangan operator dan boleh disambungkan dengan mesin pengisian dan mesin penutup.',
        },
      ],
      whatsappMsg: 'Hai Auraplex, saya sedang mencari mesin untuk melabel bahagian depan dan belakang produk saya.',
    },

    'print-and-apply': {
      metaTitle: 'Mesin Pelabel Cetak dan Tampal (Print & Apply) | Auraplex',
      metaDescription:
        'Cetak nombor kelompok, tarikh dan kod bar pada setiap label dan tampal terus dalam satu laluan. Empat model dibina di Selangor, Malaysia.',
      name: 'Cetak & tampal',
      card: 'Mencetak tarikh, nombor kelompok atau kod bar, kemudian menampal label.',
      h1: 'Mesin pelabel cetak dan tampal di Malaysia',
      intro: [
        'Mesin pelabel cetak dan tampal (print and apply) mencetak setiap label sejurus sebelum label itu ditampal pada produk. Gunakannya apabila maklumat berubah mengikut kelompok atau mengikut pek, seperti tarikh, nombor kelompok (batch) dan kod bar.',
        'Auraplex membina mesin ini di Seri Kembangan, Selangor, untuk barisan makanan, minuman, farmaseutikal, kosmetik dan logistik.',
      ],
      machinesHeading: 'Mesin cetak dan tampal kami',
      sections: [
        {
          h2: 'Bila cetak dan tampal berbaloi',
          body: [
            {
              type: 'p',
              text: 'Jika label anda tidak pernah berubah, beli label siap cetak dan gunakan mesin pelabel biasa. Mencetak terus di barisan pengeluaran berbaloi apabila:',
            },
            {
              type: 'ul',
              items: [
                'setiap kelompok perlu nombor, tarikh pengeluaran atau tarikh luputnya sendiri;',
                'setiap karton perlu kod bar atau butiran penghantaran sendiri;',
                'banyak produk berkongsi satu label kosong, dan menyimpan gulungan siap cetak untuk setiap satu akan membazir;',
                'pekerja sekarang mencetak label di meja dan menampalnya dengan tangan.',
              ],
            },
          ],
        },
        {
          h2: 'Cara mesin ini berfungsi',
          body: [
            {
              type: 'p',
              text: 'Pencetak menerima data dan mencetak label. Label tertanggal daripada kertas belakangnya, lalu disapu pada produk yang sedang lalu atau ditekan oleh pad. Kaedah pad ini dipanggil tamp: pad memegang label, bergerak ke produk dan menekannya.',
            },
            {
              type: 'p',
              text: 'Banyak mesin jenis ini menggunakan cetakan pindah terma, iaitu haba memindahkan dakwat daripada reben ke label. Reben mesti sepadan dengan bahan label, dan kosnya berulang sama seperti label. Cetakan pindah terma umumnya lebih tahan lama daripada kertas terma langsung, yang menjadi gelap apabila terkena haba dan cahaya.',
            },
          ],
        },
        {
          h2: 'Mesin mana yang patut dipilih',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'print-apply-top-labelling-machine',
                  text: 'Mencetak nombor kelompok, tarikh atau kod bar dan menampal label di atas produk dalam laluan yang sama. Pilihan umum untuk pek dan kotak di atas konveyor.',
                },
                {
                  slug: 'print-apply-labeller',
                  text: 'Dibina berasaskan pencetak TSC, dengan pad tekan pneumatik atau servo. Pad itu menekan label pada bekas plastik, dulang clamshell dan punet.',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
                  text: 'Ada penyuap automatik yang memisahkan produk dan menghantarnya satu demi satu. Pencetak menambah nombor kelompok dan tarikh pada setiap label.',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2',
                  text: 'Versi terkini mesin di atas, yang menyuap, mengekod dan melabel bahagian atas produk dalam satu laluan berterusan. Tanya kami beza kedua-duanya untuk produk anda.',
                },
              ],
            },
            {
              type: 'p',
              text: 'Jika label sudah siap dicetak dan tiada apa yang berubah antara kelompok, lihat [mesin pelabel atas dan permukaan rata](/products/labelling-machines/top-flat-surface).',
            },
          ],
        },
        {
          h2: 'Maklumat untuk sebut harga',
          body: [
            {
              type: 'ul',
              items: [
                'Sampel atau lukisan label, dengan bahagian yang berubah ditandakan.',
                'Dari mana datanya datang: ditaip bagi setiap kelompok, daripada hamparan (spreadsheet), atau daripada perisian anda sendiri.',
                'Saiz produk, dan sisi tempat label ditampal.',
                'Sasaran pengeluaran anda dan ruang yang ada di barisan.',
                'Nama pencetak yang anda guna sekarang, jika mahu mengekalkan label dan reben yang sama.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Apakah beza mesin cetak dan tampal dengan mesin pelabel biasa?',
          a: 'Mesin pelabel biasa menampal label yang sudah dicetak lebih awal. Mesin cetak dan tampal ada pencetak di dalamnya dan mencetak setiap label sejurus sebelum menampalnya, jadi kandungannya boleh berubah dari satu produk ke produk seterusnya.',
        },
        {
          q: 'Bolehkah ia menambah tarikh sahaja pada label yang sudah dicetak?',
          a: 'Boleh. Cara yang biasa ialah label berwarna daripada pencetak label anda dengan satu ruang kosong, dan mesin menambah nombor kelompok dan tarikh di situ. Sediakan ruang itu semasa anda mereka bentuk label.',
        },
        {
          q: 'Bolehkah ia mencetak kod bar dan kod QR?',
          a: 'Ia boleh mencetak kod bar dan data lain yang berubah, dan sistem kod QR boleh ditambah. Untuk kod yang akan diimbas nanti, hantar saiz dan kandungannya supaya kami boleh menguji sama ada kod itu mudah dibaca.',
        },
        {
          q: 'Bolehkah ia mengambil data daripada sistem kami?',
          a: 'Itu bergantung pada perisian anda dan pencetaknya. Beritahu kami program mana yang menyimpan data dan format fail yang boleh disimpannya. Kami akan sahkan apa yang boleh dibuat sebelum anda membuat tempahan.',
        },
      ],
      whatsappMsg: 'Hai Auraplex, saya sedang mencari mesin pelabel cetak dan tampal.',
    },

    'security-seal': {
      metaTitle: 'Mesin Pelabel Seal Keselamatan & Hologram | Auraplex',
      metaDescription:
        'Mesin yang menekan seal keselamatan di sudut kotak dan menampal label hologram pada kotak unit. Dibina di Selangor, servis seluruh Malaysia.',
      name: 'Seal keselamatan & hologram',
      card: 'Seal yang ditekan melepasi sudut kotak, dan label hologram.',
      h1: 'Mesin pelabel seal keselamatan dan hologram',
      intro: [
        'Seal keselamatan menunjukkan sama ada sesebuah kotak pernah dibuka. Label itu merentangi tepi penutup kotak, jadi kotak tidak boleh dibuka tanpa mengoyakkan atau menanggalkannya. Label hologram pula ada tugas lain: ia membantu pembeli membezakan produk asli daripada tiruan.',
        'Auraplex membina mesin pelabel untuk kedua-duanya di Seri Kembangan, Selangor. Dua daripadanya ada peranti tekan sudut yang melipat label melepasi tepi kotak dan menekannya sampai rapat.',
      ],
      machinesHeading: 'Mesin seal sudut dan hologram kami',
      sections: [
        {
          h2: 'Kotak yang boleh dilabel',
          body: [
            {
              type: 'ul',
              items: [
                '**Kotak unit:** seal di atas penutup kotak, pada satu sudut atau di tepi depan.',
                '**Karton beralun:** label sudut di sisi depan, ditekan di sekeliling sudut.',
                '**Pek rata yang perlu hologram:** label kecil di permukaan atas, tanpa lipatan.',
              ],
            },
            {
              type: 'p',
              text: 'Kotak perlu bertutup dan tidak senget sebelum sampai ke mesin. Penutup yang terangkat semula akan menarik seal sebelum pelekatnya kuat, jadi beritahu kami cara kotak anda ditutup.',
            },
          ],
        },
        {
          h2: 'Cara peranti tekan sudut berfungsi',
          body: [
            {
              type: 'ol',
              items: [
                'Sensor mengesan kotak, dan mesin menampal label dengan sebahagiannya terkeluar dari tepi kotak.',
                'Peranti tekan sudut melipat bahagian yang terkeluar itu ke bawah, ke sisi kotak.',
                'Label ditekan pada kedua-dua permukaan supaya lipatannya rapat dan hujungnya tidak terangkat.',
              ],
            },
            {
              type: 'p',
              text: 'Jika dibuat dengan tangan, melipat itulah kerja yang lambat, dan sukar untuk meletakkan setiap seal di tempat yang sama. Mesin mengulang kedudukan yang sama pada setiap kotak. Seal yang hilang atau terusik pun lebih mudah dikesan.',
            },
          ],
        },
        {
          h2: 'Mesin mana yang patut dipilih',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'top-labelling-machine-with-corner-press-device',
                  text: 'Label bermula di atas kotak dan ditekan melepasi sudut. Dibuat untuk label keselamatan anti-pemalsuan.',
                },
                {
                  slug: 'two-side-labelling-machine-with-corner-press',
                  text: 'Menampal label sudut di sisi depan kotak unit atau karton beralun dan menekannya di sekeliling sudut.',
                },
                {
                  slug: 'standard-top-labelling-machine',
                  text: 'Untuk label hologram yang ditampal rata di atas kotak unit. Mesin ini tiada peranti tekan sudut, jadi pilih yang ini jika label tidak perlu dilipat.',
                },
              ],
            },
            {
              type: 'p',
              text: 'Untuk label produk biasa pada kotak dan karton, lihat [mesin pelabel atas dan permukaan rata](/products/labelling-machines/top-flat-surface).',
            },
          ],
        },
        {
          h2: 'Memilih bahan label seal',
          body: [
            {
              type: 'p',
              text: 'Mesin meletakkan seal, tetapi bahan label yang menentukan apa berlaku apabila seseorang mengopeknya. Ada bahan yang terkoyak, ada yang meninggalkan kesan atau corak pada kotak. Tanya pembekal label anda jenis mana yang sesuai dengan kotak anda, dan uji pada kotak sebenar, kerana varnis dan laminasi mempengaruhi kekuatan lekatan.',
            },
          ],
        },
        {
          h2: 'Maklumat untuk sebut harga',
          body: [
            {
              type: 'ul',
              items: [
                'Beberapa kotak bertutup bagi setiap saiz, kosong atau berisi.',
                'Label seal atau hologram, dalam bentuk gulungan jika boleh.',
                'Gambar atau lakaran yang menunjukkan tepi mana yang ditutup oleh seal dan sejauh mana ia sampai di setiap sisi.',
                'Berapa seal bagi setiap kotak, dan sasaran pengeluaran anda.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Bolehkah mesin menampal seal di kedua-dua hujung kotak?',
          a: 'Boleh dipertimbangkan, tetapi susun atur mesin akan berubah, kerana setiap seal perlu kepala pelabel sendiri atau laluan kedua. Beritahu kami berapa seal yang diperlukan pada setiap kotak dan kami akan cadangkan susunannya.',
        },
        {
          q: 'Bolehkah ia menampal seal lut sinar?',
          a: 'Label lut sinar boleh ditampal, tetapi sesetengah sensor label tidak nampak label itu pada kertas belakang yang jernih. Hantar gulungannya sebelum kami beri sebut harga, supaya sensor yang betul dimasukkan.',
        },
        {
          q: 'Label seal atau hologram mana yang perlu saya hantar?',
          a: 'Label yang anda rancang untuk guna. Label keselamatan dan hologram biasanya datang daripada pencetak label atau badan yang mengeluarkannya. Hantar satu gulung bersama kotak anda supaya kami boleh menguji kedua-duanya sekali.',
        },
        {
          q: 'Bolehkah mesin menyemak sama ada seal ada pada kotak?',
          a: 'Sistem pemeriksaan dan penolakan boleh dipasang pada mesin pelabel kami. Beritahu kami apa yang dikira rosak, contohnya seal yang tiada atau senget, supaya pemeriksaan yang betul dimasukkan dalam sebut harga.',
        },
      ],
      whatsappMsg: 'Hai Auraplex, saya sedang mencari mesin untuk menampal seal keselamatan atau label hologram.',
    },

    custom: {
      metaTitle: 'Mesin Pelabel Tersuai Buatan Malaysia | Auraplex',
      metaDescription:
        'Mesin pelabel tersuai untuk bentuk pelik, permukaan tidak rata dan barisan sedia ada, direka dan dibina di Selangor. Lihat contoh dan cara projek berjalan.',
      name: 'Mesin tersuai',
      card: 'Bentuk pelik, permukaan tidak rata dan mesin yang dibuat ikut barisan anda.',
      h1: 'Mesin pelabel tersuai, direka dan dibina di Selangor',
      intro: [
        'Ada produk yang tidak dapat dilabel dengan mesin pelabel standard: permukaannya tidak rata, atau botolnya tidak mahu berdiri tegak. Untuk produk begini, kami mereka bentuk mesin mengikut produk itu.',
        'Reka bentuk mekanikal, pengaturcaraan, pendawaian dan pemasangan dibuat oleh pasukan kami sendiri di Seri Kembangan. Anda berurusan terus dengan orang yang membina mesin anda.',
      ],
      machinesHeading: 'Mesin tersuai dan boleh suai dalam katalog kami',
      sections: [
        {
          h2: 'Bila anda perlukan mesin tersuai',
          body: [
            {
              type: 'ul',
              items: [
                'Bentuk produk tidak sekata, jadi ia bergoyang, senget atau bergolek di atas konveyor rata.',
                'Label ditampal di tempat yang luar biasa, seperti di sisi dulang.',
                'Mesin pelabel perlu muat di ruang sempit antara mesin yang anda sudah ada.',
                'Anda mahu beberapa langkah dalam satu mesin, seperti menyuap, mencetak, melabel dan memeriksa.',
              ],
            },
            {
              type: 'p',
              text: 'Kadang-kadang anda tidak perlu mesin yang dibuat khas sepenuhnya. Dengan jig yang memegang produk, atau kedudukan label yang lain, mesin standard mungkin sudah boleh digunakan. Jika begitu, kami akan beritahu anda.',
            },
          ],
        },
        {
          h2: 'Masalah yang diselesaikan oleh setiap mesin',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'customized-top-labelling-machine',
                  text: 'Melabel bahagian atas produk yang permukaannya tidak rata, di barisan pengeluaran anda.',
                },
                {
                  slug: 'custom-top-labelling-machine-with-checking-system',
                  text: 'Untuk botol berbentuk tidak sekata. Jig penyamaan kendiri memastikan setiap botol rata di bawah kepala pelabel, dan setiap botol yang siap dilabel diperiksa di barisan.',
                },
                {
                  slug: 'one-side-wrap-around-side-labelling-machine',
                  text: 'Melilit label pada tin logam bujur, kecil dan besar. Jig tersuai menetapkan kedudukan setiap tin, dan set jig lain dipasang untuk saiz lain.',
                },
                {
                  slug: 'customized-bottom-labelling-machine',
                  text: 'Melabel bahagian bawah pek, contohnya pembungkusan sayur.',
                },
                {
                  slug: 'egg-tray-labelling-machine',
                  text: 'Melabel dulang telur, dan boleh disediakan untuk saiz dulang yang berbeza.',
                },
                {
                  slug: 'flexy-applicator',
                  text: 'Aplikator boleh suai yang kami sediakan untuk pelbagai bentuk produk dan kedudukan label. Pertimbangkan yang ini jika anda tidak perlu mesin baharu yang lengkap.',
                },
              ],
            },
            {
              type: 'p',
              text: 'Untuk label di bahagian bawah karton, dulang dan pek, lihat [mesin pelabel bawah](/products/bottom-labelling-machine) kami.',
            },
          ],
        },
        {
          h2: 'Cara projek tersuai berjalan',
          body: [
            {
              type: 'ol',
              items: [
                '**Perbincangan awal.** Anda tunjukkan produk, label dan barisan pengeluaran. Kita persetujui skop kerja secara bertulis.',
                '**Sebut harga.** Anda menerima harga tetap dan tempoh penghantaran secara bertulis.',
                '**Kejuruteraan.** Anda menyemak lukisan sebelum kami mula membina.',
                '**Pembinaan dan ujian.** Kami memasang mesin di Seri Kembangan dan membuat ujian penerimaan sebelum mesin keluar dari kilang.',
                '**Pemasangan dan latihan.** Jurutera kami memasang mesin di barisan anda dan melatih operator anda.',
              ],
            },
            {
              type: 'p',
              text: 'Selepas itu, alat ganti dan [servis](/services) datang daripada pasukan yang sama.',
            },
          ],
        },
        {
          h2: 'Maklumat untuk sebut harga',
          body: [
            {
              type: 'ul',
              items: [
                'Sampel produk dalam setiap saiz, termasuk yang paling sukar dilabel.',
                'Label itu sendiri, atau saiz dan bahannya.',
                'Video pendek yang menunjukkan cara kerja itu dibuat sekarang.',
                'Sasaran pengeluaran anda, dan mesin sebelum serta selepas mesin pelabel.',
                'Ruang lantai, serta bekalan elektrik dan udara termampat yang ada.',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: 'Bagaimana saya tahu sama ada saya perlu mesin tersuai?',
          a: 'Hantar gambar atau sampel. Jika produk boleh berdiri atau terbaring dengan stabil dan label ditampal pada permukaan rata atau bulat, mesin standard biasanya sudah memadai. Jika tidak, kami cuba penyelesaian jig dahulu, barulah mesin tersuai.',
        },
        {
          q: 'Bolehkah satu mesin tersuai melabel beberapa produk?',
          a: 'Selalunya boleh. Bentuk yang berbeza boleh berkongsi satu mesin jika setiap satu ada set jig sendiri. Tunjukkan semua produk dari awal, kerana menambah produk yang jauh berbeza kemudian mungkin bermakna sebahagian mesin perlu dibina semula.',
        },
        {
          q: 'Bolehkah ia disambungkan ke barisan sedia ada kami?',
          a: 'Boleh. Kami semak susun atur barisan, bekalan elektrik dan udara dahulu, kemudian menguruskan pemasangan mekanikal, pendawaian sensor dan tetapan kawalan.',
        },
        {
          q: 'Berapa harga mesin pelabel tersuai?',
          a: 'Harga bergantung pada cara produk perlu dipegang, berapa label yang ditampal, sasaran pengeluaran, dan tambahan seperti pencetakan atau pemeriksaan. Kami beri harga tetap selepas skop dipersetujui secara bertulis.',
        },
        {
          q: 'Bolehkah saya melihat mesin sebelum membuat tempahan?',
          a: 'Boleh. Datang ke kilang kami di Seri Kembangan dan bawa sampel. Kami akan mengujinya pada aplikator yang paling hampir sesuai sambil anda melihat sendiri. Sila tetapkan masa dengan kami dahulu.',
        },
      ],
      whatsappMsg: 'Hai Auraplex, saya ada produk yang memerlukan mesin pelabel tersuai.',
    },
  },
};

/** Written for Chinese readers, not word for word from EN. Same facts and structure. */
const ZH: LandingLocaleText = {
  ui: {
    breadcrumbLabel: '面包屑导航',
    eyebrow: '雪兰莪史里肯邦安制造',
    viewMachine: '查看机型',
    faqEyebrow: '常见问题',
    faqHeading: '客户常问的问题',
    guidesHeading: '相关指南',
    otherTypesHeading: '其他类型的贴标机',
    allMachines: '查看全部贴标机',
    quote: '获取报价',
    whatsapp: 'WhatsApp',
    ctaHeading: '让我们看看您要贴标的产品',
    ctaBody: '把产品和标签的照片发给我们，或带样品到史里肯邦安的工厂来。我们会告诉您哪款机器合适，价钱多少。',
    hubHeading: '按类型找贴标机',
    hubBody: '每一页都说明这类机器能贴什么产品，以及我们同类机型之间的差别。',
  },
  pages: {
    'round-bottle': {
      metaTitle: '马来西亚圆瓶贴标机与环绕贴标机 | Auraplex',
      metaDescription: '圆瓶、广口瓶和罐用的环绕贴标机，雪兰莪设计制造。比较五款机型的差别，并了解询价时要准备哪些资料。',
      name: '圆瓶与环绕贴标机',
      card: '标签绕着瓶、罐和软管贴一圈。',
      h1: '马来西亚圆瓶贴标机',
      intro: [
        '圆瓶贴标机一边转动瓶子，一边把不干胶标签绕着瓶身贴上去，所以也叫环绕贴标机，广口瓶和罐同样适用。Auraplex 在雪兰莪史里肯邦安设计并制造这类机器，有半自动和全自动两种。',
        '下面介绍我们用于圆瓶贴标的五款机器、它们之间的差别，以及选型时需要您提供的资料。',
      ],
      machinesHeading: '我们的圆瓶与环绕贴标机',
      sections: [
        {
          h2: '哪些容器可以贴',
          body: [
            {
              type: 'p',
              text: '能平稳滚动的容器，基本上都适合：圆瓶、广口瓶、罐、软管和其他圆柱形容器。食品饮料、化妆品、制药、个人护理和化工产品都在用这类机器。',
            },
            {
              type: 'p',
              text: '标签可以贴满一整圈，也可以只贴一部分，例如圆形广口瓶正面的一张标签。贴标的那一段瓶身，上下要一样直。如果瓶身有锥度，直边标签绕着绕着就会往上或往下偏。您的瓶子若是上下粗细不同，请先告诉我们，标签可能要裁成弧形。',
            },
          ],
        },
        {
          h2: '工作原理',
          body: [
            {
              type: 'ol',
              items: [
                '瓶子进入机器：半自动机型由操作员放入，全自动机型由输送带送入。',
                '传感器检测到瓶子，机器开始把标签从底纸上剥离送出。',
                '瓶子贴着标签转动，标签随着转动逐步压紧。',
                '贴好标签的瓶子被取出，或继续进入产线的下一道工序。',
              ],
            },
          ],
        },
        {
          h2: '该选哪一款',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'semi-auto-round-bottle-labelling-machine',
                  text: '只做一件事：在圆形容器上贴环绕标签。如果由操作员逐瓶放入，而且您的产品全是圆瓶，选这款最简单。',
                },
                {
                  slug: 'semi-auto-wrap-around-labelling-machine',
                  text: '适合瓶型较杂的工厂。除了圆瓶和广口瓶的环绕标签，它还能在椭圆瓶和不对称瓶上分别贴正面和背面标签，瓶子由定制夹具固定。',
                },
                {
                  slug: 'vertical-wrap-around-labelling-machine',
                  text: '另一款半自动机器，同样在圆瓶上贴环绕标签。可以请我们用您的瓶子，拿它跟半自动圆瓶贴标机作比较。',
                },
                {
                  slug: 'two-in-one-wrap-around-side-labelling-machine',
                  text: '圆瓶和侧面平直的容器共用一台机器。它可以先把每件产品转到同一个方位再贴，标签每次都落在同一位置。',
                },
                {
                  slug: 'body-neck-labelling-machine',
                  text: '适合瓶颈呈锥形、需要贴两张标签的圆瓶：瓶身一张，瓶颈一张。',
                },
              ],
            },
            {
              type: 'p',
              text: '还在考虑人工放瓶还是用输送带，可以先看[全自动与半自动贴标机对比](/guides/automatic-vs-semi-automatic-labelling-machine)。正面和背面都是平面的瓶子，请看[双面贴标机](/products/labelling-machines/double-side)。',
            },
          ],
        },
        {
          h2: '询价时请提供',
          body: [
            {
              type: 'ul',
              items: [
                '所有要贴标的瓶子的直径和高度，或直接寄几个空瓶。',
                '标签的宽度和长度，有样品卷更好。',
                '每小时或每天要贴多少瓶。',
                '标签是否要对准瓶子的把手、瓶盖或瓶身上的印刷。',
                '是否还要打印批号或有效期。',
              ],
            },
            {
              type: 'p',
              text: '决定之前，我们可以先用您自己的瓶子做贴标测试。',
            },
          ],
        },
      ],
      faq: [
        {
          q: '一台机器可以贴不同大小的瓶子吗？',
          a: '可以，只要在机器设定的范围内。换瓶型时，操作员把机器调到新瓶子的尺寸，再换上对应的标签卷。请把现在用的和以后可能增加的尺寸都告诉我们，我们会按整个范围来配置机器。',
        },
        {
          q: '标签头尾能对齐吗？',
          a: '只要瓶身直、瓶子站得正、标签长度裁得准，就能对齐。标签比瓶身周长稍长，接口处会重叠；短了，就会留一条缝。多数人会选择留一点重叠。测试时我们会用您的标签来确认。',
        },
        {
          q: '机器可以打印批号或有效期吗？',
          a: '可以。环绕贴标机可以加装打码或打印装置。请告诉我们要打印什么内容，以及打在标签的哪个位置。',
        },
        {
          q: '瓶子有水或刚从冷藏取出，可以贴吗？',
          a: '瓶身有水或结了水珠，大多数不干胶标签都粘不牢。请先把瓶子弄干，或在冷藏之前贴标。如果都做不到，请告诉我们，也问问您的标签印刷厂有没有适合潮湿表面的胶。',
        },
        {
          q: '圆瓶贴标机多少钱？',
          a: '我们按每台机器的实际用途报价。价钱要看是半自动还是全自动、要适应多少种瓶子尺寸，以及是否需要打印日期、标签对位等附加功能。把资料发给我们，我们会给您书面报价。',
        },
      ],
      whatsappMsg: '您好 Auraplex，我想找一台圆瓶贴标机。',
    },

    'top-flat-surface': {
      metaTitle: '马来西亚平面贴标机与顶部贴标机 | Auraplex',
      metaDescription: '在纸盒、纸箱、盖子、托盘和袋装产品顶面贴标的机器，雪兰莪制造。看看我们其中四款顶部贴标机有什么不同，并获取报价。',
      name: '平面与顶部贴标机',
      card: '标签贴在纸盒、纸箱、盖子、托盘和袋装产品的顶面。',
      h1: '马来西亚平面贴标机与顶部贴标机',
      intro: [
        '产品在输送带上经过时，顶部贴标机把不干胶标签贴在产品朝上的那一面，所以也常叫平面贴标机。纸盒、纸箱、盖子、托盘和袋装产品，一般都用这种机器。',
        'Auraplex 在雪兰莪史里肯邦安制造顶部贴标机，从贴单件盒的标准机型，到能自动送料并逐张打印标签的机型都有。',
      ],
      machinesHeading: '我们的顶部与平面贴标机',
      sections: [
        {
          h2: '哪些产品可以贴',
          body: [
            {
              type: 'ul',
              items: [
                '**纸盒与纸箱：**顶面的产品标签、条码和运输标记。',
                '**盖子与杯桶：**圆盖或方盖，例如雪糕盖和食品容器。',
                '**托盘：**贴在已包装托盘的封膜或盖子上。',
                '**软包袋与塑料袋：**装了产品或未装产品、能平放的袋子。',
              ],
            },
            {
              type: 'p',
              text: '贴标的位置要有一块平面，而且要比标签稍大。这块范围里如果有凸边、接缝或提手，标签就会起皱。装了产品的袋子也能贴，前提是里面的东西能摊平，所以请把装好的和空的样品都寄给我们。',
            },
          ],
        },
        {
          h2: '工作原理',
          body: [
            {
              type: 'p',
              text: '产品在输送带上隔开一定距离前进。传感器检测到产品的前沿，就开始出标。底纸绕过一道锐利的边，标签随之剥离，贴到移动中的产品上，再被抚平，不让空气留在标签下面。',
            },
            {
              type: 'p',
              text: '标签要贴得正，靠两点：导轨让产品在输送带上不歪斜，标签送出的速度跟产品一致。这两项在安装时由我们调好，换产品时再作调整。',
            },
          ],
        },
        {
          h2: '该选哪一款',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'top-labelling-machine',
                  text: '贴单件盒和瓦楞纸箱的平整顶面。如果您主要贴纸盒纸箱，先看这一款。',
                },
                {
                  slug: 'standard-top-labelling-machine',
                  text: '贴小件包装：单件盒、雪糕盖和软包袋，也可以贴全息标签。',
                },
                {
                  slug: 'flat-labelling-machine',
                  text: '适合平面产品种类较多的工厂。纸盒、纸箱、盖子、袋装产品和托盘都能贴，产品在输送带上移动时把标签抚平。',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
                  text: '适合整叠摆放、又要打日期的平面包装。送料器把产品分开，逐件送出，打印机先在标签上打印批号和日期，然后才贴标。',
                },
              ],
            },
            {
              type: 'p',
              text: '如果每张标签的内容都不同，请看[打印贴标机](/products/labelling-machines/print-and-apply)。如果标签要折过盒边，请看[封口标贴标机](/products/labelling-machines/security-seal)。如果顶面不平整，请看[定制贴标机](/products/labelling-machines/custom)。',
            },
          ],
        },
        {
          h2: '询价时请提供',
          body: [
            {
              type: 'ul',
              items: [
                '最小和最大产品的长、宽、高。',
                '标签尺寸，以及一张标明贴标位置的照片。',
                '目标产量：每小时或每天多少件。',
                '产品是人工放上去，还是从现有的输送带过来。',
                '标签上要打印什么：日期、批号或条码。',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: '顶部贴标机和平面贴标机有什么不同？',
          a: '差别很小。两者都是把标签贴在朝上的平面，供应商常用这两个名称来称呼同一类机器。在我们的产品里，顶部贴标机主要用于纸盒和纸箱，平面贴标机的适用范围更广，还包括盖子、袋装产品和托盘。',
        },
        {
          q: '贴袋装产品会起皱吗？',
          a: '只要袋子能平放、里面的东西分布均匀，通常不会。起皱多半是因为标签下面有空气或结块。建议用您自己生产线上装好的产品来测试。',
        },
        {
          q: '可以加装到现有的生产线吗？',
          a: '可以。顶部贴标机可以与输送带、日期打印机和其他设备配合使用。如果合适的位置已经有输送带，可能只需要加一台标签施贴器。',
        },
        {
          q: '同一台机器可以同时贴顶部和底部吗？',
          a: '顶部和底部的标签需要各自的贴标头。我们也制造底部贴标机。如果您的产品上下都要贴，请告诉我们，我们会为您规划布局。',
        },
      ],
      whatsappMsg: '您好 Auraplex，我想找一台贴平面产品的顶部贴标机。',
    },

    'double-side': {
      metaTitle: '马来西亚双面贴标机：瓶子正反面贴标 | Auraplex',
      metaDescription: '瓶子、广口瓶、塑料桶和盒子的正反面贴标机，雪兰莪制造。比较双面、三面与半自动机型，选出适合您产品的一款。',
      name: '双面与正反面贴标机',
      card: '在瓶子和容器的正面、背面各贴一张标签。',
      h1: '双面贴标机：瓶子正反面贴标',
      intro: [
        '双面贴标机在同一个容器上贴两张独立的标签，正面一张，背面一张。椭圆瓶、方瓶和扁瓶没办法用一张标签绕一整圈，用这种机器正合适。',
        'Auraplex 在雪兰莪史里肯邦安制造双面、正反面和三面贴标机。产量较小的话，也有一款半自动机器可以贴正反面。',
      ],
      machinesHeading: '我们的双面与正反面贴标机',
      sections: [
        {
          h2: '哪些容器可以贴',
          body: [
            {
              type: 'p',
              text: '常见的有洗手液、个人护理用品和清洁剂的瓶子，还有广口瓶、罐、塑料桶和盒子。正面标签放品牌，背面标签放成分、使用说明或法规要求的内容。',
            },
            {
              type: 'p',
              text: '每一面都要有一块平面，或者只朝一个方向弯的弧面。像瓶肩那样两个方向都弯的地方，标签贴不平，所以标签尺寸不要超出瓶面平整的部分。',
            },
          ],
        },
        {
          h2: '工作原理',
          body: [
            { type: 'p', text: '以自动机型为例：' },
            {
              type: 'ol',
              items: [
                '先把容器隔开，让它们逐个到达贴标头。',
                '导轨扶正每个容器，让它正对贴标头。',
                '传感器检测到容器，机器在两侧各贴一张标签。',
                '容器继续前进，标签同时被压紧。',
              ],
            },
            {
              type: 'p',
              text: '两张标签在同一流程里贴上，每瓶的标签高度和间距都保持一致。人工贴的话，正面和背面往往一高一低。',
            },
          ],
        },
        {
          h2: '该选哪一款',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'two-side-labelling-machine',
                  text: '瓶、罐和盒子都能贴的通用机型。一次贴好两面，贴标头、速度和布局按您的产线配置。',
                },
                {
                  slug: 'front-back-labelling-machine',
                  text: '适合椭圆形和矩形容器，正面一张标签，背面一张标签。',
                },
                {
                  slug: 'three-side-labelling-machine',
                  text: '适合方形和矩形容器，一张标签覆盖三个面。',
                },
                {
                  slug: 'semi-auto-wrap-around-labelling-machine',
                  text: '适合小批量和异形瓶。操作员把瓶子放进夹具，机器贴上正面和背面标签。圆瓶的环绕标签它也能贴。',
                },
              ],
            },
            {
              type: 'p',
              text: '如果您的瓶子全是圆的，用[圆瓶贴标机](/products/labelling-machines/round-bottle)更简单，一张标签就能放下正反面的内容。',
            },
          ],
        },
        {
          h2: '询价时请提供',
          body: [
            {
              type: 'ul',
              items: [
                '每种瓶子两三个样品。如果是旋盖后才贴标，请连瓶盖一起寄。',
                '正面和背面标签的尺寸，已印好的话请附上样品。',
                '每张标签的位置，从瓶底量起。',
                '目标产量，以及瓶子是否从灌装机或旋盖机过来。',
                '是否要打日期，或检查两面标签有没有漏贴。',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: '正面和背面的标签可以不同大小吗？',
          a: '通常可以。输送带机型如果两侧各有一个贴标头，两张标签的大小和形状可以不同。请把两种尺寸都给我们，方便配置机器。',
        },
        {
          q: '双面贴标机也能贴圆瓶吗？',
          a: '按圆瓶配置后可以贴，不过圆瓶通常用环绕贴标机更合适。如果圆瓶和侧面平直的容器您都有，可以看看我们的二合一环绕与侧面贴标机。',
        },
        {
          q: '我的瓶子不对称，还能贴吗？',
          a: '通常可以。瓶子歪斜或站不正时，会用按瓶形制作的夹具固定，再贴标签。请寄一个样品，让我们检查。',
        },
        {
          q: '我需要全自动机器吗？',
          a: '要看产量。半自动机器需要操作员逐个放瓶，适合中小批量。全自动机器很少需要人工干预，还可以跟灌装机和旋盖机连线。',
        },
      ],
      whatsappMsg: '您好 Auraplex，我想找一台能贴产品正反面标签的机器。',
    },

    'print-and-apply': {
      metaTitle: '马来西亚打印贴标机（即打即贴） | Auraplex',
      metaDescription: '在每张标签上打印批号、日期和条码，随即贴到产品上，一次完成。四款打印贴标机，马来西亚雪兰莪制造。',
      name: '打印贴标机',
      card: '先打印日期、批号或条码，随即贴标。',
      h1: '马来西亚打印贴标机',
      intro: [
        '打印贴标机也叫打印贴标一体机：每张标签先打印，马上贴到产品上。如果日期、批号、条码这些内容每批不同，甚至每件不同，就适合用这种机器。',
        'Auraplex 在雪兰莪史里肯邦安制造这类机器，用于食品、饮料、制药、化妆品和物流产线。',
      ],
      machinesHeading: '我们的打印贴标机',
      sections: [
        {
          h2: '什么情况值得用打印贴标',
          body: [
            {
              type: 'p',
              text: '如果标签内容从来不变，买印好的标签，配一台普通贴标机就够了。遇到以下情况，在产线上打印才划算：',
            },
            {
              type: 'ul',
              items: [
                '每一批都有自己的批号、生产日期或有效期；',
                '每个纸箱都要有自己的条码或运输资料；',
                '很多产品共用一款空白标签，如果每种都备一卷印好的标签，会造成浪费；',
                '现在是员工在桌上打印标签，再用手一张张贴。',
              ],
            },
          ],
        },
        {
          h2: '工作原理',
          body: [
            {
              type: 'p',
              text: '打印机收到数据后打印标签，标签从底纸上剥离，然后贴到产品上。贴法有两种：产品经过时把标签抚平贴上，或由压贴头压上去。后一种叫压贴（tamp）：压贴头先固定住标签，移到产品上，再压紧。',
            },
            {
              type: 'p',
              text: '这类机器很多采用热转印，也就是用热力把碳带上的油墨转印到标签上。碳带要跟标签材质匹配，而且和标签一样是长期耗材。热敏纸遇热和见光会变黑，热转印的字迹一般更耐久。',
            },
          ],
        },
        {
          h2: '该选哪一款',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'print-apply-top-labelling-machine',
                  text: '打印批号、日期或条码，并在同一流程中贴到产品顶部。输送带上的袋装产品和盒子，一般选这款。',
                },
                {
                  slug: 'print-apply-labeller',
                  text: '以 TSC 打印机为核心，配气动或伺服压贴头，把标签压贴到塑料容器、翻盖盒和果蔬盒上。',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
                  text: '多了自动送料器，把产品分开并逐件送出。打印机在每张标签上打印批号和日期。',
                },
                {
                  slug: 'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2',
                  text: '上面那款的升级版，送料、打码和顶部贴标在一个连续流程里完成。两款哪一款更适合您的产品，欢迎向我们查询。',
                },
              ],
            },
            {
              type: 'p',
              text: '如果标签已经印好，每批内容也不变，请看[平面与顶部贴标机](/products/labelling-machines/top-flat-surface)。',
            },
          ],
        },
        {
          h2: '询价时请提供',
          body: [
            {
              type: 'ul',
              items: [
                '标签样品或设计图，并标出会变动的内容。',
                '数据从哪里来：每批手动输入、电子表格，还是您自己的软件。',
                '产品尺寸，以及标签贴在哪一面。',
                '目标产量，以及产线上可用的空间。',
                '如果想继续用原来的标签和碳带，请告诉我们现有打印机的型号。',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: '打印贴标机跟普通贴标机有什么不同？',
          a: '普通贴标机贴的是事先印好的标签。打印贴标机内置打印机，每张标签都在贴上之前才打印，所以每件产品的内容都可以不同。',
        },
        {
          q: '标签已经印好了，可以只加打日期吗？',
          a: '可以。常见的做法是由标签印刷厂印好彩色标签，留一块空白，再由机器打上批号和日期。设计标签时记得预留这个位置。',
        },
        {
          q: '可以打印条码和二维码吗？',
          a: '可以打印条码和其他可变内容，也可以加装二维码系统。如果码之后要扫描，请把尺寸和内容发给我们，让我们测试是否容易读取。',
        },
        {
          q: '可以从我们自己的系统读取数据吗？',
          a: '要看您的软件和打印机。请告诉我们数据存在哪个程序里，可以存成什么格式。下单之前，我们会先确认能不能做到。',
        },
      ],
      whatsappMsg: '您好 Auraplex，我想找一台打印贴标机。',
    },

    'security-seal': {
      metaTitle: '马来西亚纸盒封口贴标机与防伪标签贴标机 | Auraplex',
      metaDescription: '把封口标折过盒角压紧，或在单件盒顶面贴全息防伪标签的机器。雪兰莪制造，全马提供维修服务。',
      name: '封口标与防伪标贴标机',
      card: '折过盒角压紧的封口标，以及全息防伪标签。',
      h1: '纸盒封口贴标机与全息防伪标签贴标机',
      intro: [
        '封口标（防拆标签）让人看得出盒子有没有被打开过。它横贴在盒盖的开口边上，要打开盒子，就一定会撕破或掀起标签。全息标签的用途不同，是帮助买家分辨真货和假货。',
        '这两种标签，Auraplex 都有对应的贴标机，在雪兰莪史里肯邦安制造。其中两款带压角装置，会把标签折过盒边，再压紧。',
      ],
      machinesHeading: '我们的压角与全息标签贴标机',
      sections: [
        {
          h2: '哪些盒子可以贴',
          body: [
            {
              type: 'ul',
              items: [
                '**单件盒：**封口标贴在盒盖开口处，可以贴在一个角上，也可以贴在前沿。',
                '**瓦楞纸箱：**贴在前侧的边角标签，沿边角压紧。',
                '**需要全息标签的平面包装：**顶面贴一张小标签，不用折边。',
              ],
            },
            {
              type: 'p',
              text: '盒子到达机器之前要先盖好，而且方正不变形。盒盖如果会弹开，胶还没粘牢，封口标就被扯起来了，所以请告诉我们您的盒子是怎么封合的。',
            },
          ],
        },
        {
          h2: '压角装置怎么工作',
          body: [
            {
              type: 'ol',
              items: [
                '传感器检测到盒子，机器贴上标签，让一部分标签伸出盒边。',
                '压角装置把伸出的部分往下折，贴到盒子侧面。',
                '再沿着两个面压紧，折边服帖，两端不翘起。',
              ],
            },
            {
              type: 'p',
              text: '人工贴封口标，最花时间的就是折边，而且很难每个都贴在同一位置。机器在每个盒子上重复同样的位置，哪个盒子漏贴，或封口标被动过，也更容易看出来。',
            },
          ],
        },
        {
          h2: '该选哪一款',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'top-labelling-machine-with-corner-press-device',
                  text: '标签从盒子顶面贴起，再折过边角压紧。专门用于防伪安全标签。',
                },
                {
                  slug: 'two-side-labelling-machine-with-corner-press',
                  text: '在单件盒或瓦楞纸箱的前侧贴边角标签，并沿边角压紧。',
                },
                {
                  slug: 'standard-top-labelling-machine',
                  text: '用来贴平放在单件盒顶面的全息标签。它没有压角装置，标签不用折边时才选这款。',
                },
              ],
            },
            {
              type: 'p',
              text: '纸盒和纸箱上的一般产品标签，请看[平面与顶部贴标机](/products/labelling-machines/top-flat-surface)。',
            },
          ],
        },
        {
          h2: '封口标的材质怎么选',
          body: [
            {
              type: 'p',
              text: '机器负责把封口标贴到位，但被人撕开时会怎样，取决于标签材质。有的一撕就破，有的会在盒子上留下痕迹或图案。请向标签供应商了解哪一种适合您的纸盒，并在实际使用的纸盒上测试，因为上光油和覆膜都会影响粘性。',
            },
          ],
        },
        {
          h2: '询价时请提供',
          body: [
            {
              type: 'ul',
              items: [
                '每种尺寸各几个封好的盒子，空盒或装了产品的都可以。',
                '封口标或全息标签，最好是整卷。',
                '照片或草图，标明封口标盖住哪条边，两面各贴多长。',
                '每个盒子贴几张封口标，以及目标产量。',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: '可以在盒子两端都贴封口标吗？',
          a: '可以考虑，但机器布局会不同，因为每张封口标都要有自己的贴标头，或者让盒子再过一次机器。请告诉我们每个盒子要贴几张，我们会建议合适的配置。',
        },
        {
          q: '可以贴透明封口标吗？',
          a: '透明标签可以贴，但有些标签传感器识别不到透明底纸上的透明标签。报价之前请先把标签卷寄给我们，好配上合适的传感器。',
        },
        {
          q: '应该寄哪一种封口标或全息标签给你们？',
          a: '您打算使用的那一种。安全标签和全息标签一般由标签印刷厂或发放标签的机构提供。请把一卷标签和盒子一起寄来，方便我们放在一起测试。',
        },
        {
          q: '机器可以检查封口标有没有贴上吗？',
          a: '我们的贴标机可以加装检测和剔除系统。请告诉我们哪些情况算不良品，例如漏贴或贴歪，我们会在报价时纳入合适的检测功能。',
        },
      ],
      whatsappMsg: '您好 Auraplex，我想找一台贴封口标或全息防伪标签的机器。',
    },

    custom: {
      metaTitle: '马来西亚定制贴标机：异形产品贴标 | Auraplex',
      metaDescription: '为异形产品、不平整表面和现有产线定制的贴标机，雪兰莪设计制造。看看实际机型，以及定制项目怎么进行。',
      name: '定制贴标机',
      card: '异形产品、不平整的表面，以及按您产线制造的机器。',
      h1: '定制贴标机，雪兰莪设计制造',
      intro: [
        '有些产品上不了标准贴标机：表面不平整，或者瓶子站不直。遇到这类产品，我们按产品来设计机器。',
        '机械设计、编程、接线和组装，都由我们史里肯邦安自己的团队完成。跟您沟通的，就是制造这台机器的人。',
      ],
      machinesHeading: '产品目录里的定制与可调整机型',
      sections: [
        {
          h2: '什么时候需要定制',
          body: [
            {
              type: 'ul',
              items: [
                '产品形状不规则，放在平的输送带上会摇晃、倾斜或滚动。',
                '贴标位置特殊，例如托盘侧面。',
                '贴标机要放进现有机器之间的狭窄空间。',
                '几道工序要在一台机器上完成，例如送料、打印、贴标和检测。',
              ],
            },
            {
              type: 'p',
              text: '有时并不需要整台定制。加一个固定产品的夹具，或换一个贴标位置，标准机型可能就够用了。如果是这样，我们会直接告诉您。',
            },
          ],
        },
        {
          h2: '每款机器解决什么问题',
          body: [
            {
              type: 'machines',
              items: [
                {
                  slug: 'customized-top-labelling-machine',
                  text: '在您的产线上，给表面不平整的产品贴顶部标签。',
                },
                {
                  slug: 'custom-top-labelling-machine-with-checking-system',
                  text: '用于异形瓶。自平衡夹具让每个瓶子在贴标头下保持水平，贴好的每一瓶都在产线上接受检测。',
                },
                {
                  slug: 'one-side-wrap-around-side-labelling-machine',
                  text: '在大小不同的椭圆形金属罐上贴环绕标签。定制夹具为每个罐定位，换尺寸时换上另一套夹具。',
                },
                {
                  slug: 'customized-bottom-labelling-machine',
                  text: '在包装底部贴标，例如蔬菜包装。',
                },
                {
                  slug: 'egg-tray-labelling-machine',
                  text: '给蛋托贴标，可以按不同规格的蛋托配置。',
                },
                {
                  slug: 'flexy-applicator',
                  text: '可灵活调整的施贴器，由我们按不同产品形状和贴标位置配置。如果不需要整台新机器，可以考虑这款。',
                },
              ],
            },
            {
              type: 'p',
              text: '纸箱、托盘和袋装产品要在底部贴标，请看我们的[底部贴标机](/products/bottom-labelling-machine)。',
            },
          ],
        },
        {
          h2: '定制项目怎么进行',
          body: [
            {
              type: 'ol',
              items: [
                '**需求调研。**您让我们看产品、标签和产线，双方以书面形式确认工作范围。',
                '**报价。**您会收到书面的固定价格和交货期。',
                '**工程设计。**动工之前，图纸先给您过目。',
                '**制造与测试。**机器在史里肯邦安组装，出厂前先做验收测试。',
                '**安装与培训。**我们的工程师在您的产线上安装调试，并培训操作员。',
              ],
            },
            {
              type: 'p',
              text: '之后的零件供应和[维修服务](/services)，也由同一支团队负责。',
            },
          ],
        },
        {
          h2: '询价时请提供',
          body: [
            {
              type: 'ul',
              items: [
                '每种尺寸的产品样品，包括最难贴的那一种。',
                '标签实物，或标签的尺寸和材质。',
                '一段短片，让我们看看现在是怎么贴的。',
                '目标产量，以及贴标机前后各接什么机器。',
                '可用的地面空间、电源和压缩空气。',
              ],
            },
          ],
        },
      ],
      faq: [
        {
          q: '怎么知道我需不需要定制？',
          a: '发一张照片或寄一个样品给我们。如果产品能放稳，标签又贴在平面或圆柱面上，标准机型通常就够用。如果不行，我们先看能不能用夹具解决，再考虑定制机器。',
        },
        {
          q: '一台定制机器可以贴几种产品吗？',
          a: '多数情况可以。不同形状的产品可以共用一台机器，只要各有一套夹具。请一开始就让我们看到所有产品，因为以后再加入差别很大的产品，机器可能有一部分要重做。',
        },
        {
          q: '可以接入我们现有的产线吗？',
          a: '可以。我们会先查看产线布局、电源和气源，再负责机械安装、传感器接线和控制设置。',
        },
        {
          q: '定制贴标机多少钱？',
          a: '要看产品怎么固定、要贴几张标签、产量多少，以及是否需要打印或检测等附加功能。工作范围以书面确认后，我们会给您固定报价。',
        },
        {
          q: '下单之前可以先看机器吗？',
          a: '可以。欢迎带样品到我们史里肯邦安的工厂，我们会用最接近的施贴器当场为您试贴。来之前请先跟我们约时间。',
        },
      ],
      whatsappMsg: '您好 Auraplex，我有一款产品需要定制贴标机。',
    },
  },
};

export const LANDING_TEXT: Record<LandingLocale, LandingLocaleText> = {
  en: EN,
  ms: MS,
  zh: ZH,
};

export function landingLocale(locale: string): LandingLocale {
  return locale === 'ms' || locale === 'zh' ? locale : 'en';
}

/** Path of a landing page without the language prefix. */
export function landingPath(slug: LandingSlug): string {
  return `/products/labelling-machines/${slug}`;
}

export type LocalizedLandingPage = LandingPageText & {
  slug: LandingSlug;
  machines: readonly string[];
  guides: readonly string[];
};

/** Every landing page in `locale`, in hub order. */
export function getLandingPages(locale: string): LocalizedLandingPage[] {
  const { pages } = LANDING_TEXT[landingLocale(locale)];
  return LANDING_PAGES.map((p) => ({ ...p, ...pages[p.slug] }));
}

export function getLandingPage(slug: string, locale: string): LocalizedLandingPage | undefined {
  return getLandingPages(locale).find((p) => p.slug === slug);
}

export function landingUi(locale: string): LandingUi {
  return LANDING_TEXT[landingLocale(locale)].ui;
}
