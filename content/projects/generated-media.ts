import type { ProjectEntry } from "./types";
import { curatedProjectMedia } from "./curated-media";

type ProjectGeneratedMedia = Pick<ProjectEntry, "thumbnail" | "media">;

export const generatedProjectMedia = {
  ...curatedProjectMedia,
  "studio-iskra": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/studio-iskra/thumbnail.png",
        "video": "/projects/studio-iskra/thumbnail.mp4",
        "width": 1956,
        "height": 1048
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "Studio Iskra FAQ, with answers about booking and equipment opening one by one",
        "loop": true,
        "desktop": {
          "src": "/projects/studio-iskra/media-01.mp4",
          "poster": "/projects/studio-iskra/media-01-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "video",
        "alt": "Studio Iskra photo gallery opening into a full-screen viewer",
        "loop": true,
        "desktop": {
          "src": "/projects/studio-iskra/media-02.mp4",
          "poster": "/projects/studio-iskra/media-02-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "video",
        "alt": "Studio Iskra mobile homepage, with studio photos circling the booking button and the menu open",
        "loop": true,
        "desktop": {
          "src": "/projects/studio-iskra/media-03.mp4",
          "poster": "/projects/studio-iskra/media-03-poster.png",
          "width": 1180,
          "height": 2006
        }
      },
      {
        "kind": "image",
        "alt": "Studio Iskra photo grid of the Big Studio, with a switch to the Paris Room",
        "desktop": {
          "src": "/projects/studio-iskra/media-04.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Studio Iskra booking form with the date, session length and choice of studio",
        "desktop": {
          "src": "/projects/studio-iskra/media-05.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Studio Iskra contact section with a map of the studio’s location in Warsaw",
        "desktop": {
          "src": "/projects/studio-iskra/media-06.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "video",
        "alt": "Studio Iskra homepage from the studio description and photos to booking and contact",
        "loop": true,
        "desktop": {
          "src": "/projects/studio-iskra/media-07.mp4",
          "poster": "/projects/studio-iskra/media-07-poster.png",
          "width": 1958,
          "height": 1042
        }
      }
    ]
  },
  "ohgotmi": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/ohgotmi/thumbnail.png",
        "video": "/projects/ohgotmi/thumbnail.mp4",
        "width": 1958,
        "height": 1041
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "Ohgotmi 404 page, a rotating 3D tunnel of type with a link back home",
        "loop": true,
        "desktop": {
          "src": "/projects/ohgotmi/media-01.mp4",
          "poster": "/projects/ohgotmi/media-01-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Ohgotmi contact form over a turning fan of film stills",
        "loop": true,
        "desktop": {
          "src": "/projects/ohgotmi/media-02.mp4",
          "poster": "/projects/ohgotmi/media-02-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Ohgotmi footer, where the letters of the large red wordmark blur under the cursor",
        "loop": true,
        "desktop": {
          "src": "/projects/ohgotmi/media-03.mp4",
          "poster": "/projects/ohgotmi/media-03-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Two rows of Ohgotmi photo projects sliding in opposite directions",
        "loop": true,
        "desktop": {
          "src": "/projects/ohgotmi/media-04.mp4",
          "poster": "/projects/ohgotmi/media-04-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Ohgotmi mobile homepage with the video projects and the menu open",
        "loop": true,
        "desktop": {
          "src": "/projects/ohgotmi/media-05.mp4",
          "poster": "/projects/ohgotmi/media-05-poster.png",
          "width": 780,
          "height": 1690
        }
      },
      {
        "kind": "video",
        "alt": "Ohgotmi video projects grid, with titles appearing on hover",
        "loop": true,
        "desktop": {
          "src": "/projects/ohgotmi/media-06.mp4",
          "poster": "/projects/ohgotmi/media-06-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Ohgotmi homepage film slider, then the Metamorphosis project page",
        "loop": true,
        "desktop": {
          "src": "/projects/ohgotmi/media-07.mp4",
          "poster": "/projects/ohgotmi/media-07-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Ohgotmi mobile contact form with a fan of film stills turning behind it",
        "loop": true,
        "desktop": {
          "src": "/projects/ohgotmi/media-08.mp4",
          "poster": "/projects/ohgotmi/media-08-poster.png",
          "width": 1180,
          "height": 2092
        }
      },
      {
        "kind": "image",
        "alt": "Ohgotmi homepage with the introduction and the first two video projects",
        "desktop": {
          "src": "/projects/ohgotmi/media-09.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Ohgotmi contact details above a full-width red wordmark",
        "desktop": {
          "src": "/projects/ohgotmi/media-10.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Ohgotmi contact page with a dark form and a fan of film stills",
        "desktop": {
          "src": "/projects/ohgotmi/media-11.png",
          "width": 1955,
          "height": 1047
        }
      }
    ]
  },
  "axiros-axf-axess": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/axiros-axf-axess/thumbnail.png",
        "video": "/projects/axiros-axf-axess/thumbnail.mp4",
        "width": 1956,
        "height": 1048
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "AXESS login screen on a phone",
        "loop": true,
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-01.mp4",
          "poster": "/projects/axiros-axf-axess/media-01-poster.png",
          "width": 780,
          "height": 1690
        }
      },
      {
        "kind": "video",
        "alt": "AXF start page in the dark theme, with the notifications panel opening",
        "loop": true,
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-02.mp4",
          "poster": "/projects/axiros-axf-axess/media-02-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "AXF component inspector showing the permissions set on one part of a page",
        "loop": true,
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-03.mp4",
          "poster": "/projects/axiros-axf-axess/media-03-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "image",
        "alt": "Customer Support Portal start page with search, shortcuts, devices and Axiros Academy lessons",
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-05.png",
          "width": 1433,
          "height": 1992
        }
      },
      {
        "kind": "image",
        "alt": "Customer Support Portal device page with a router’s status and Wi-Fi settings",
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-06.png",
          "width": 1433,
          "height": 900
        }
      },
      {
        "kind": "video",
        "alt": "AXF login screen beside a photo of a satellite dish",
        "loop": true,
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-07.mp4",
          "poster": "/projects/axiros-axf-axess/media-07-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "video",
        "alt": "AXF navigation menu opening over the start page in the light theme",
        "loop": true,
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-08.mp4",
          "poster": "/projects/axiros-axf-axess/media-08-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Customer Support Portal loading screen, with placeholders in the shape of the page",
        "loop": true,
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-09.mp4",
          "poster": "/projects/axiros-axf-axess/media-09-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "image",
        "alt": "AXF network topology diagram with the details of one device open",
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-10.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "AXF code editor with a file tree and a Python file open",
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-11.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "AXF table of devices grouped by model, in the dark theme",
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-12.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "AXF table of devices grouped by model, in the light theme",
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-13.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "AXF device search with a filter form beside the results table",
        "desktop": {
          "src": "/projects/axiros-axf-axess/media-14.png",
          "width": 1955,
          "height": 1047
        }
      }
    ]
  },
  "portfolio-v1-yansons": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/portfolio-v1-yansons/thumbnail.png",
        "video": "/projects/portfolio-v1-yansons/thumbnail.mp4",
        "width": 1958,
        "height": 1041
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "Folio V1 homepage, with the blurred colour background changing on each click",
        "loop": true,
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-01.mp4",
          "poster": "/projects/portfolio-v1-yansons/media-01-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "image",
        "alt": "Folio V1 contact section with social links over a grey, orange and blue gradient",
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-02.png",
          "width": 1955,
          "height": 1038
        }
      },
      {
        "kind": "video",
        "alt": "Folio V1 scroll from rows of outlined Contact Me lettering to the contact section",
        "loop": true,
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-03.mp4",
          "poster": "/projects/portfolio-v1-yansons/media-03-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "Outlined Contact Me lettering repeated across a black screen",
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-04.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "video",
        "alt": "Folio V1 full-screen menu, with the outlined links flipping over on hover",
        "loop": true,
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-05.mp4",
          "poster": "/projects/portfolio-v1-yansons/media-05-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "image",
        "alt": "Folio V1 full-screen menu in its light version",
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-06.png",
          "width": 1955,
          "height": 1039
        }
      },
      {
        "kind": "video",
        "alt": "Folio V1 on a phone, from the contact section to the open menu",
        "loop": true,
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-07.mp4",
          "poster": "/projects/portfolio-v1-yansons/media-07-poster.png",
          "width": 1180,
          "height": 2220
        }
      },
      {
        "kind": "video",
        "alt": "Folio V1 projects section on a phone, moving on from Kinoproby",
        "loop": true,
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-08.mp4",
          "poster": "/projects/portfolio-v1-yansons/media-08-poster.png",
          "width": 1180,
          "height": 2144
        }
      },
      {
        "kind": "image",
        "alt": "Diana Milkanova’s store in the Folio V1 project slider",
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-09.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "video",
        "alt": "Folio V1 project slider moving between sites with the Next button",
        "loop": true,
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-10.mp4",
          "poster": "/projects/portfolio-v1-yansons/media-10-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "video",
        "alt": "Folio V1 scroll from the introduction into the project slider",
        "loop": true,
        "desktop": {
          "src": "/projects/portfolio-v1-yansons/media-11.mp4",
          "poster": "/projects/portfolio-v1-yansons/media-11-poster.png",
          "width": 1956,
          "height": 1048
        }
      }
    ]
  },
  "kinoproby": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/kinoproby/thumbnail.png",
        "video": "/projects/kinoproby/thumbnail.mp4",
        "width": 1955,
        "height": 1047
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "Kinoproby homepage with a full-screen film, the menu open and the first work sliders",
        "loop": true,
        "desktop": {
          "src": "/projects/kinoproby/media-01.mp4",
          "poster": "/projects/kinoproby/media-01-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Kinoproby mobile homepage from the opening image to the work sliders",
        "loop": true,
        "desktop": {
          "src": "/projects/kinoproby/media-02.mp4",
          "poster": "/projects/kinoproby/media-02-poster.png",
          "width": 780,
          "height": 1690
        }
      },
      {
        "kind": "video",
        "alt": "Kinoproby Photo page with the side menu opening and closing",
        "loop": true,
        "desktop": {
          "src": "/projects/kinoproby/media-03.mp4",
          "poster": "/projects/kinoproby/media-03-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Kinoproby Metro page with short films over a grainy photo of a metro platform",
        "loop": true,
        "desktop": {
          "src": "/projects/kinoproby/media-04.mp4",
          "poster": "/projects/kinoproby/media-04-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "video",
        "alt": "Kinoproby Metro series on a phone, one short film after another",
        "loop": true,
        "desktop": {
          "src": "/projects/kinoproby/media-05.mp4",
          "poster": "/projects/kinoproby/media-05-poster.png",
          "width": 780,
          "height": 1690
        }
      },
      {
        "kind": "video",
        "alt": "Kinoproby Commercial page on a phone, with the client list and films",
        "loop": true,
        "desktop": {
          "src": "/projects/kinoproby/media-06.mp4",
          "poster": "/projects/kinoproby/media-06-poster.png",
          "width": 780,
          "height": 1690
        }
      },
      {
        "kind": "image",
        "alt": "End of the Kinoproby Commercial page, with the Layah film and social links",
        "desktop": {
          "src": "/projects/kinoproby/media-07.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Kinoproby About page with the two founders, their services and clients",
        "desktop": {
          "src": "/projects/kinoproby/media-08.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Kinoproby slider with a black and white photo from the Slow Down exhibition, a hand covered in ants",
        "desktop": {
          "src": "/projects/kinoproby/media-09.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "End of the Kinoproby Metro page on a phone, with two films and social links",
        "desktop": {
          "src": "/projects/kinoproby/media-10.png",
          "width": 780,
          "height": 1690
        }
      }
    ]
  },
  "diana-milkanova": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/diana-milkanova/thumbnail.png",
        "video": "/projects/diana-milkanova/thumbnail.mp4",
        "width": 1955,
        "height": 1047
      }
    },
    "media": [
      {
        "kind": "image",
        "alt": "Diana Milkanova collection page with coats, trousers and jackets in a three-column grid",
        "desktop": {
          "src": "/projects/diana-milkanova/media-01.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Diana Milkanova homepage with a black leather jacket and the cookie banner",
        "desktop": {
          "src": "/projects/diana-milkanova/media-02.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "video",
        "alt": "Diana Milkanova store menu over a blurred collection page, with links lighting up on hover",
        "loop": true,
        "desktop": {
          "src": "/projects/diana-milkanova/media-03.mp4",
          "poster": "/projects/diana-milkanova/media-03-poster.png",
          "width": 1958,
          "height": 1042
        }
      },
      {
        "kind": "video",
        "alt": "Diana Milkanova mobile homepage with a runway-style film and the menu opening over it",
        "loop": true,
        "desktop": {
          "src": "/projects/diana-milkanova/media-04.mp4",
          "poster": "/projects/diana-milkanova/media-04-poster.png",
          "width": 772,
          "height": 1678
        }
      },
      {
        "kind": "image",
        "alt": "Diana Milkanova store menu open over the blurred homepage photo",
        "desktop": {
          "src": "/projects/diana-milkanova/media-05.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Diana Milkanova newsletter pop-up offering 10% off a first order",
        "desktop": {
          "src": "/projects/diana-milkanova/media-06.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "video",
        "alt": "Diana Milkanova on a phone, from the coats and jackets page to a brown leather jacket",
        "loop": true,
        "desktop": {
          "src": "/projects/diana-milkanova/media-07.mp4",
          "poster": "/projects/diana-milkanova/media-07-poster.png",
          "width": 772,
          "height": 1684
        }
      },
      {
        "kind": "video",
        "alt": "Diana Milkanova’s Mia Coat page, scrolling from the photos to matching pieces",
        "loop": true,
        "desktop": {
          "src": "/projects/diana-milkanova/media-08.mp4",
          "poster": "/projects/diana-milkanova/media-08-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "Diana Milkanova’s Mia Coat page with the photo, price, size and description",
        "desktop": {
          "src": "/projects/diana-milkanova/media-09.png",
          "width": 1955,
          "height": 1047
        }
      }
    ]
  }
} satisfies Record<string, ProjectGeneratedMedia>;
