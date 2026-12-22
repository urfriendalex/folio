import type { ProjectEntry } from "./types";

type ProjectCuratedMedia = Pick<ProjectEntry, "thumbnail" | "media">;

/** Checked-in captures that are edited directly and must not be overwritten by the media generator. */
export const curatedProjectMedia = {
  "foca-loca": {
    thumbnail: {
      desktop: {
        poster: "/projects/foca-loca/thumbnail-v8.png",
        video: "/projects/foca-loca/thumbnail-v8.mp4",
        width: 1956,
        height: 1048,
      },
    },
    media: [
      {
        kind: "video",
        loop: true,
        alt: "Foca Loca homepage from the hero film through the location and footer",
        desktop: {
          src: "/projects/foca-loca/media-01-v8.mp4",
          poster: "/projects/foca-loca/media-01-poster-v8.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        loop: true,
        alt: "Foca Loca About page opening and bakery story",
        desktop: {
          src: "/projects/foca-loca/media-02-v8.mp4",
          poster: "/projects/foca-loca/media-02-poster-v8.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        loop: true,
        alt: "Foca Loca Contact page with shop details and enquiry options",
        desktop: {
          src: "/projects/foca-loca/media-03-v7.mp4",
          poster: "/projects/foca-loca/media-03-poster-v7.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        loop: true,
        alt: "Foca Loca mobile homepage film and the choice between pickup and team orders",
        desktop: {
          src: "/projects/foca-loca/mobile-01-hero-order-v8.mp4",
          poster: "/projects/foca-loca/mobile-01-hero-order-poster-v8.png",
          width: 780,
          height: 1680,
        },
      },
      {
        kind: "video",
        loop: true,
        alt: "Mobile menu board with focaccia fillings, prices and extras",
        desktop: {
          src: "/projects/foca-loca/mobile-02-menu-v8.mp4",
          poster: "/projects/foca-loca/mobile-02-menu-poster-v8.png",
          width: 780,
          height: 1680,
        },
      },
      {
        kind: "video",
        loop: true,
        alt: "Mobile About page from the shop interior to the founders’ story",
        desktop: {
          src: "/projects/foca-loca/mobile-03-about-v8.mp4",
          poster: "/projects/foca-loca/mobile-03-about-poster-v8.png",
          width: 780,
          height: 1680,
        },
      },
      {
        kind: "image",
        alt: "About us title over the warmly lit Rue Royale dining room",
        desktop: {
          src: "/projects/foca-loca/still-desktop-about-v6.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "image",
        alt: "Foca Loca takeaway bag beneath the mobile wordmark",
        desktop: {
          src: "/projects/foca-loca/still-mobile-packaging-v6.png",
          width: 780,
          height: 1680,
        },
      },
      {
        kind: "image",
        alt: "Olive branch above the first dishes on the green mobile menu",
        desktop: {
          src: "/projects/foca-loca/still-mobile-menu-v6.png",
          width: 780,
          height: 1680,
        },
      },
    ],
  },
  "aryna-ostapenko": {
    "thumbnail": {
      "desktop": {
        "video": "/projects/aryna-ostapenko/desktop-styles-v1.mp4",
        "poster": "/projects/aryna-ostapenko/desktop-styles-poster-v1.png",
        "width": 1956,
        "height": 1048
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "The dark WebGL carousel rearranges around VOID from Wheel to DNA to Spiral",
        "loop": true,
        "desktop": {
          "src": "/projects/aryna-ostapenko/desktop-styles-v1.mp4",
          "poster": "/projects/aryna-ostapenko/desktop-styles-poster-v1.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "VOID surrounded by tilted covers in the Drift layout",
        "desktop": {
          "src": "/projects/aryna-ostapenko/still-desktop-drift.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Slide dissolves into Grid, then the type index switches to dark mode and returns to Grid",
        "loop": true,
        "desktop": {
          "src": "/projects/aryna-ostapenko/desktop-layouts-v2.mp4",
          "poster": "/projects/aryna-ostapenko/desktop-layouts-poster-v2.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "A sequence of photographs opens the VOID editorial and folds back into the curved carousel",
        "loop": true,
        "desktop": {
          "src": "/projects/aryna-ostapenko/desktop-void-v2.mp4",
          "poster": "/projects/aryna-ostapenko/desktop-void-poster-v2.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "Seven columns of campaign films, product studies and editorial portraits",
        "desktop": {
          "src": "/projects/aryna-ostapenko/still-desktop-grid.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Big captions appear over Miista as the mobile stack unfolds into a spiral and scrolls to VOID",
        "loop": true,
        "desktop": {
          "src": "/projects/aryna-ostapenko/mobile-styles-v2.mp4",
          "poster": "/projects/aryna-ostapenko/mobile-styles-poster-v2.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "The Miista campaign framed by receding covers in Tunnel on mobile",
        "desktop": {
          "src": "/projects/aryna-ostapenko/still-mobile-tunnel.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Opening VOID from the mobile grid and scrolling through the editorial portraits",
        "loop": true,
        "desktop": {
          "src": "/projects/aryna-ostapenko/mobile-void-v3.mp4",
          "poster": "/projects/aryna-ostapenko/mobile-void-poster-v3.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "The mobile grid gives way to the project index and Aryna’s About panel",
        "loop": true,
        "desktop": {
          "src": "/projects/aryna-ostapenko/mobile-layouts-v1.mp4",
          "poster": "/projects/aryna-ostapenko/mobile-layouts-poster-v1.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "Aryna’s portrait, biography and contact links on mobile",
        "desktop": {
          "src": "/projects/aryna-ostapenko/still-mobile-about.png",
          "width": 780,
          "height": 1680
        }
      }
    ]
  },
  "liza-karasiova": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/liza-karasiova/thumbnail-v1.png",
        "video": "/projects/liza-karasiova/thumbnail-v1.mp4",
        "width": 1956,
        "height": 1048
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "Liza’s name in script appears above the work index before the page scrolls to a Warsaw postcard",
        "loop": true,
        "desktop": {
          "src": "/projects/liza-karasiova/homepage-v4.mp4",
          "poster": "/projects/liza-karasiova/homepage-poster-v4.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "The pointer leaves stamps and fans out a row of portraits on About",
        "loop": true,
        "desktop": {
          "src": "/projects/liza-karasiova/about-cursor-v2.mp4",
          "poster": "/projects/liza-karasiova/about-cursor-poster-v2.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "The open portrait strip across Liza’s desktop biography",
        "desktop": {
          "src": "/projects/liza-karasiova/still-desktop-about.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "The pointer lights up dots around the contact links",
        "loop": true,
        "desktop": {
          "src": "/projects/liza-karasiova/contact-cursor-v2.mp4",
          "poster": "/projects/liza-karasiova/contact-cursor-poster-v2.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "The mobile introduction scrolls into a stacked index of styling work",
        "loop": true,
        "desktop": {
          "src": "/projects/liza-karasiova/mobile-home-v2.mp4",
          "poster": "/projects/liza-karasiova/mobile-home-poster-v2.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Portraits cycle over pink lettering on the mobile About page",
        "loop": true,
        "desktop": {
          "src": "/projects/liza-karasiova/mobile-about-v1.mp4",
          "poster": "/projects/liza-karasiova/mobile-about-poster-v1.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "The mobile campaign archive switches from an editorial sequence to a two-column grid",
        "loop": true,
        "desktop": {
          "src": "/projects/liza-karasiova/mobile-campaign-grid-v1.mp4",
          "poster": "/projects/liza-karasiova/mobile-campaign-grid-poster-v1.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "Campaign photographs arranged in two columns on a phone",
        "desktop": {
          "src": "/projects/liza-karasiova/still-mobile-campaign-grid.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "Portrait and handwritten message on the mobile Warsaw postcard",
        "desktop": {
          "src": "/projects/liza-karasiova/still-mobile-postcard.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "A pink Warsaw postcard with lipstick marks across Liza’s portrait",
        "desktop": {
          "src": "/projects/liza-karasiova/still-desktop-postcard.png",
          "width": 1956,
          "height": 1048
        }
      }
    ]
  },
  "y2k-warsaw": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/y2k-warsaw/thumbnail-v3.png",
        "video": "/projects/y2k-warsaw/thumbnail-v3.mp4",
        "width": 1956,
        "height": 1048
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "Y2K WARSAW desktop scroll from the homepage through new arrivals, a product, and the cart",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-01-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-01-poster-v3.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Y2K WARSAW desktop header collapsing on scroll, then opening again",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-02-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-02-poster-v3.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Y2K WARSAW desktop brands menu opening and closing",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-03-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-03-poster-v3.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Y2K WARSAW desktop add to cart and cart drawer",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-05-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-05-poster-v3.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Y2K WARSAW mobile scroll from the homepage through new arrivals, a product, and the cart",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-06-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-06-poster-v3.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Y2K WARSAW mobile menu opening and closing",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-07-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-07-poster-v3.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Y2K WARSAW mobile brands list expanding in the menu",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-08-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-08-poster-v3.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Y2K WARSAW mobile filter drawer opening and closing",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-10-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-10-poster-v3.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Y2K WARSAW mobile add to cart and cart drawer",
        "loop": true,
        "desktop": {
          "src": "/projects/y2k-warsaw/media-11-v3.mp4",
          "poster": "/projects/y2k-warsaw/media-11-poster-v3.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "Y2K WARSAW product page",
        "desktop": {
          "src": "/projects/y2k-warsaw/media-04.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "Y2K WARSAW mobile product page",
        "desktop": {
          "src": "/projects/y2k-warsaw/media-09.png",
          "width": 780,
          "height": 1680
        }
      }
    ]
  },
  "lumano": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/lumano/thumbnail.png",
        "video": "/projects/lumano/thumbnail.mp4",
        "width": 1956,
        "height": 1048
      }
    },
    "media": [
      {
        "kind": "video",
        "alt": "The Marked by Fire film gives way to selected pieces and a rotating silver ring",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-01-v8.mp4",
          "poster": "/projects/lumano/media-01-poster-v8.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Worn pairs editorial photography with the jewelry in each look",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-02-v8.mp4",
          "poster": "/projects/lumano/media-02-poster-v8.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "The first Worn look and its linked jewelry on mobile",
        "desktop": {
          "src": "/projects/lumano/media-12-v7.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Silver Rings filtered by availability on desktop",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-03-v8.mp4",
          "poster": "/projects/lumano/media-03-poster-v8.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Silver rings arranged in a two-column mobile collection",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-06-v9.mp4",
          "poster": "/projects/lumano/media-06-poster-v9.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Fragmento in made-to-order and ready-to-ship sizes with a close-up of the finish",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-10-v8.mp4",
          "poster": "/projects/lumano/media-10-poster-v8.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "The Fragmento size guide matches 53 mm to size 13 before the ring goes into the cart",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-04-v7.mp4",
          "poster": "/projects/lumano/media-04-poster-v7.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "The mobile calculator recommends size 13 and the cart confirms the selected ring",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-08-v8.mp4",
          "poster": "/projects/lumano/media-08-poster-v8.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "Double Nail Cross pendant with the chain choice and shipping details",
        "desktop": {
          "src": "/projects/lumano/media-11-v7.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "The mobile Shop menu opens to jewelry categories",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-07-v7.mp4",
          "poster": "/projects/lumano/media-07-poster-v7.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Mobile search suggests matching products as the shopper types ring",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-09-v7.mp4",
          "poster": "/projects/lumano/media-09-poster-v7.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Fire. Ash. Silver. introduces the maker and his story from Lima to Poland",
        "loop": true,
        "desktop": {
          "src": "/projects/lumano/media-05-v8.mp4",
          "poster": "/projects/lumano/media-05-poster-v8.png",
          "width": 1956,
          "height": 1048
        }
      }
    ]
  },
  "mon-nom-bakery": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/mon-nom-bakery/thumbnail-video-poster.png",
        "video": "/projects/mon-nom-bakery/thumbnail.mp4",
        "width": 1956,
        "height": 1048
      }
    },
    "media": [
      {
        "kind": "image",
        "alt": "Mon Nom Bakery localized mobile landing",
        "desktop": {
          "src": "/projects/mon-nom-bakery/media-01.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "Mon Nom Bakery Sanity-managed mobile menu",
        "desktop": {
          "src": "/projects/mon-nom-bakery/media-03.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Mon Nom Bakery smooth menu scroll with animated images and active item highlights",
        "loop": true,
        "desktop": {
          "src": "/projects/mon-nom-bakery/media-04.mp4",
          "poster": "/projects/mon-nom-bakery/media-04-poster.png",
          "width": 2400,
          "height": 1194
        }
      },
      {
        "kind": "video",
        "alt": "Mon Nom Bakery real contextual preview click and full-screen image viewer",
        "loop": true,
        "desktop": {
          "src": "/projects/mon-nom-bakery/media-05.mp4",
          "poster": "/projects/mon-nom-bakery/media-05-poster.png",
          "width": 2400,
          "height": 1194
        }
      }
    ]
  },
  "lina-tsapova": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/lina-tsapova/thumbnail.png",
        "video": "/projects/lina-tsapova/thumbnail.mp4",
        "width": 1956,
        "height": 1048
      }
    },
    "media": [
      {
        "kind": "image",
        "alt": "Lina Tsapova modeling portfolio",
        "desktop": {
          "src": "/projects/lina-tsapova/media-01.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "Lina Tsapova photography portfolio",
        "desktop": {
          "src": "/projects/lina-tsapova/media-02.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "image",
        "alt": "Lina Tsapova about and contact page",
        "desktop": {
          "src": "/projects/lina-tsapova/media-03.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Lina Tsapova desktop view transitions",
        "loop": true,
        "desktop": {
          "src": "/projects/lina-tsapova/media-04.mp4",
          "poster": "/projects/lina-tsapova/media-04-poster.png",
          "width": 2404,
          "height": 1192
        }
      },
      {
        "kind": "video",
        "alt": "Lina Tsapova mobile portfolio transition",
        "loop": true,
        "desktop": {
          "src": "/projects/lina-tsapova/media-05.mp4",
          "poster": "/projects/lina-tsapova/media-05-poster.png",
          "width": 432,
          "height": 934
        }
      },
      {
        "kind": "video",
        "alt": "Lina Tsapova mobile gallery lightbox",
        "loop": true,
        "desktop": {
          "src": "/projects/lina-tsapova/media-06.mp4",
          "poster": "/projects/lina-tsapova/media-06-poster.png",
          "width": 432,
          "height": 934
        }
      }
    ]
  },
  "pastel-muse": {
    "thumbnail": {
      "desktop": {
        "poster": "/projects/pastel-muse/thumbnail.png",
        "video": "/projects/pastel-muse/thumbnail.mp4",
        "width": 1955,
        "height": 1047
      }
    },
    "media": [
      {
        "kind": "image",
        "alt": "Pastel Muse landing",
        "desktop": {
          "src": "/projects/pastel-muse/media-05.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Pastel Muse desktop landing, style grid, and results",
        "loop": true,
        "desktop": {
          "src": "/projects/pastel-muse/media-04.mp4",
          "poster": "/projects/pastel-muse/media-04-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Pastel Muse mobile intro",
        "loop": true,
        "desktop": {
          "src": "/projects/pastel-muse/media-01.mp4",
          "poster": "/projects/pastel-muse/media-01-poster.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Pastel Muse mobile landing and results",
        "loop": true,
        "desktop": {
          "src": "/projects/pastel-muse/media-02.mp4",
          "poster": "/projects/pastel-muse/media-02-poster.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "image",
        "alt": "Pastel Muse registration experience",
        "desktop": {
          "src": "/projects/pastel-muse/media-07.png",
          "width": 1955,
          "height": 1047
        }
      },
      {
        "kind": "image",
        "alt": "Blooming Diva photo-day experience",
        "desktop": {
          "src": "/projects/pastel-muse/media-10.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Blooming Diva desktop grid switcher and image zoom",
        "loop": true,
        "desktop": {
          "src": "/projects/pastel-muse/media-08.mp4",
          "poster": "/projects/pastel-muse/media-08-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Blooming Diva mobile grid switcher",
        "loop": true,
        "desktop": {
          "src": "/projects/pastel-muse/media-03.mp4",
          "poster": "/projects/pastel-muse/media-03-poster.png",
          "width": 780,
          "height": 1680
        }
      },
      {
        "kind": "video",
        "alt": "Wild Grace desktop grid switcher and image zoom",
        "loop": true,
        "desktop": {
          "src": "/projects/pastel-muse/media-09.mp4",
          "poster": "/projects/pastel-muse/media-09-poster.png",
          "width": 1956,
          "height": 1048
        }
      },
      {
        "kind": "video",
        "alt": "Wild Grace mobile grid switcher and image zoom",
        "loop": true,
        "desktop": {
          "src": "/projects/pastel-muse/media-13.mp4",
          "poster": "/projects/pastel-muse/media-13-poster.png",
          "width": 780,
          "height": 1680
        }
      }
    ]
  },
  "full-course-studio": {
    thumbnail: {
      desktop: {
        poster: "/projects/full-course-studio/thumbnail.png",
        video: "/projects/full-course-studio/thumbnail.mp4",
        width: 1956,
        height: 1048,
      },
    },
    media: [
      {
        kind: "video",
        alt: "Preloader, then the hero figure morphing through pastry forms",
        loop: true,
        desktop: {
          src: "/projects/full-course-studio/media-01.mp4",
          poster: "/projects/full-course-studio/media-01-poster.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        alt: "Hover on navigation, the call button, and the work links",
        loop: true,
        desktop: {
          src: "/projects/full-course-studio/media-02.mp4",
          poster: "/projects/full-course-studio/media-02-poster.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        alt: "Mark settings for colour, detail, size, and the next pastry form",
        loop: true,
        desktop: {
          src: "/projects/full-course-studio/media-03.mp4",
          poster: "/projects/full-course-studio/media-03-poster.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        alt: "Dark mode, with the atmosphere gradient shifting to the night palette",
        loop: true,
        desktop: {
          src: "/projects/full-course-studio/media-04.mp4",
          poster: "/projects/full-course-studio/media-04-poster.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        alt: "Language switch from English to Polish, then Russian",
        loop: true,
        desktop: {
          src: "/projects/full-course-studio/media-05.mp4",
          poster: "/projects/full-course-studio/media-05-poster.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        alt: "Service scenes: a search ad, a social post, and a café menu on a phone",
        loop: true,
        desktop: {
          src: "/projects/full-course-studio/media-06.mp4",
          poster: "/projects/full-course-studio/media-06-poster.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        alt: "Footer wordmark: glyphs scatter under the pointer, then the press changes the pose",
        loop: true,
        desktop: {
          src: "/projects/full-course-studio/media-07.mp4",
          poster: "/projects/full-course-studio/media-07-poster.png",
          width: 1956,
          height: 1048,
        },
      },
      {
        kind: "video",
        alt: "Mobile preloader, mark settings, the ads phone scene, and a footer wordmark tap",
        loop: true,
        desktop: {
          src: "/projects/full-course-studio/media-08.mp4",
          poster: "/projects/full-course-studio/media-08-poster.png",
          width: 780,
          height: 1680,
        },
      },
    ],
  },
} satisfies Record<string, ProjectCuratedMedia>;
