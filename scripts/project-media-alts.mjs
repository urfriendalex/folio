/**
 * Alt text and video labels for the generated galleries, keyed by project slug and source filename in
 * `media/project-sources/<slug>/`. Describe what the capture shows, in one short sentence without a full stop.
 * `generate-project-media.mjs` writes these into `generated-media.ts`. Curated projects keep theirs in
 * `content/projects/curated-media.ts`.
 */
export const PROJECT_MEDIA_ALTS = {
  "studio-iskra": {
    "faq-accordion.mov": "Studio Iskra FAQ, with answers about booking and equipment opening one by one",
    "gallery.mov": "Studio Iskra photo gallery opening into a full-screen viewer",
    "mob.mov": "Studio Iskra mobile homepage, with studio photos circling the booking button and the menu open",
    "Screenshot 2026-04-28 at 11.47.45 PM.png":
      "Studio Iskra photo grid of the Big Studio, with a switch to the Paris Room",
    "Screenshot 2026-04-28 at 11.47.58 PM.png":
      "Studio Iskra booking form with the date, session length and choice of studio",
    "Screenshot 2026-04-28 at 11.48.05 PM.png":
      "Studio Iskra contact section with a map of the studio’s location in Warsaw",
    "scroll.mov": "Studio Iskra homepage from the studio description and photos to booking and contact",
  },
  "ohgotmi": {
    "404.mov": "Ohgotmi 404 page, a rotating 3D tunnel of type with a link back home",
    "contact.mov": "Ohgotmi contact form over a turning fan of film stills",
    "footer-hover.mov": "Ohgotmi footer, where the letters of the large red wordmark blur under the cursor",
    "gallery.mov": "Two rows of Ohgotmi photo projects sliding in opposite directions",
    "mobile-scroll.mov": "Ohgotmi mobile homepage with the video projects and the menu open",
    "projects-hover.mov": "Ohgotmi video projects grid, with titles appearing on hover",
    "projects-interaction.mov":
      "Ohgotmi homepage film slider, then the Metamorphosis project page",
    "ScreenRecording_05-04-2026 9-00-23 PM_1.mov":
      "Ohgotmi mobile contact form with a fan of film stills turning behind it",
    "Screenshot 2026-04-28 at 11.55.50 PM.png":
      "Ohgotmi homepage with the introduction and the first two video projects",
    "Screenshot 2026-04-28 at 11.57.11 PM.png":
      "Ohgotmi contact details above a full-width red wordmark",
    "Screenshot 2026-04-29 at 12.14.43 AM.png":
      "Ohgotmi contact page with a dark form and a fan of film stills",
  },
  "axiros-axf-axess": {
    "axf-mobile-login.mov": "AXESS login screen on a phone",
    "dark-theme-simple-video.mov": "AXF start page in the dark theme, with the notifications panel opening",
    "edit-mode.mov": "AXF component inspector showing the permissions set on one part of a page",
    "landing-light.jpg":
      "Customer Support Portal start page with search, shortcuts, devices and Axiros Academy lessons",
    "light-device-view.jpg": "Customer Support Portal device page with a router’s status and Wi-Fi settings",
    "login.mov": "AXF login screen beside a photo of a satellite dish",
    "menu-hover-colored-theme-search.mov":
      "AXF navigation menu opening over the start page in the light theme",
    "preloader-csp.mov": "Customer Support Portal loading screen, with placeholders in the shape of the page",
    "Screenshot 2026-04-29 at 1.04.48 AM.png":
      "AXF network topology diagram with the details of one device open",
    "Screenshot 2026-04-29 at 1.07.45 AM.png": "AXF code editor with a file tree and a Python file open",
    "Screenshot 2026-04-29 at 12.30.20 AM.png": "AXF table of devices grouped by model, in the dark theme",
    "Screenshot 2026-04-29 at 12.30.38 AM.png": "AXF table of devices grouped by model, in the light theme",
    "Screenshot 2026-04-29 at 12.33.09 AM.png": "AXF device search with a filter form beside the results table",
  },
  "portfolio-v1-yansons": {
    "bg-change.mov": "Folio V1 homepage, with the blurred colour background changing on each click",
    "contact-light.png": "Folio V1 contact section with social links over a grey, orange and blue gradient",
    "contact-me.mov": "Folio V1 scroll from rows of outlined Contact Me lettering to the contact section",
    "contact.png": "Outlined Contact Me lettering repeated across a black screen",
    "menu-interaction .mov": "Folio V1 full-screen menu, with the outlined links flipping over on hover",
    "menu-light.png": "Folio V1 full-screen menu in its light version",
    "mob-menu.mov": "Folio V1 on a phone, from the contact section to the open menu",
    "mob-projects.mov": "Folio V1 projects section on a phone, moving on from Kinoproby",
    "project.png": "Diana Milkanova’s store in the Folio V1 project slider",
    "projects-interaction .mov": "Folio V1 project slider moving between sites with the Next button",
    "scroll.mov": "Folio V1 scroll from the introduction into the project slider",
  },
  "kinoproby": {
    "landing-intro.mov": "Kinoproby homepage with a full-screen film, the menu open and the first work sliders",
    "landing-scroll.mov": "Kinoproby mobile homepage from the opening image to the work sliders",
    "menu.mov": "Kinoproby Photo page with the side menu opening and closing",
    "metro-scroll copy.mov": "Kinoproby Metro page with short films over a grainy photo of a metro platform",
    "metro-scroll.mov": "Kinoproby Metro series on a phone, one short film after another",
    "mobile-scroll.mov": "Kinoproby Commercial page on a phone, with the client list and films",
    "Screenshot 2026-04-29 at 12.17.24 AM.png":
      "End of the Kinoproby Commercial page, with the Layah film and social links",
    "Screenshot 2026-04-29 at 12.18.23 AM.png":
      "Kinoproby About page with the two founders, their services and clients",
    "Screenshot 2026-04-29 at 12.18.53 AM.png":
      "Kinoproby slider with a black and white photo from the Slow Down exhibition, a hand covered in ants",
    "Screenshot 2026-05-04 at 9.11.33 PM.png":
      "End of the Kinoproby Metro page on a phone, with two films and social links",
  },
  "diana-milkanova": {
    "big-grid.png": "Diana Milkanova collection page with coats, trousers and jackets in a three-column grid",
    "cookie.png": "Diana Milkanova homepage with a black leather jacket and the cookie banner",
    "menu-hover.mov": "Diana Milkanova store menu over a blurred collection page, with links lighting up on hover",
    "menu-mobile.mov": "Diana Milkanova mobile homepage with a runway-style film and the menu opening over it",
    "menu.png": "Diana Milkanova store menu open over the blurred homepage photo",
    "newsletter.png": "Diana Milkanova newsletter pop-up offering 10% off a first order",
    "product-interaction .mov":
      "Diana Milkanova on a phone, from the coats and jackets page to a brown leather jacket",
    "product-page.mov": "Diana Milkanova’s Mia Coat page, scrolling from the photos to matching pieces",
    "product-scroll.png": "Diana Milkanova’s Mia Coat page with the photo, price, size and description",
  },
};
