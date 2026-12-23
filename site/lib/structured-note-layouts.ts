/** Manually authored presentation offsets (UTF-16 code units), SHA-256 of exact UTF-8 source.
 * Scope: initial eight worked examples plus three context/limitation examples from U04.
 * No clinical wording is duplicated here. Future layouts require explicit review of the entire passage.
 */
import type { NoteLayout } from './structured-notes';

export const NOTE_LAYOUTS: Readonly<Record<string, NoteLayout>> = {
  'endocarditis-surgical-thresholds#other-indications': {
    sha256: '5f20671a42a8ff66044bd47305461d55105dbbd04d4845fd641ccda682367d38',
    groups: [
      {
        kind: 'list',
        pieces: [
          {
            end: 142,
            emphasisEnd: 32,
          },
          {
            end: 484,
            emphasisEnd: 168,
          },
          {
            end: 562,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 719,
          },
        ],
      },
    ],
  },
  'la-laa-thrombus#sec-grading': {
    sha256: '66f16f100e14e7a4bbec1cbcb733eb66f56bdb897279c8d257c7b17e1aa2e80c',
    groups: [
      {
        kind: 'list',
        pieces: [
          {
            end: 121,
            emphasisEnd: 14,
          },
          {
            end: 234,
            emphasisEnd: 147,
          },
          {
            end: 348,
            emphasisEnd: 252,
          },
          {
            end: 452,
            emphasisEnd: 364,
          },
        ],
      },
      {
        kind: 'paragraphs',
        pieces: [
          {
            end: 640,
          },
        ],
      },
    ],
  },
  'ctrcd-definitions#esc-ctrcd-asymptomatic': {
    sha256: '84632fa4599109bc04de44df81426c5769c39722d0de8b4c29441e73e4047dea',
    groups: [
      {
        kind: 'list',
        pieces: [
          {
            end: 35,
            emphasisEnd: 7,
          },
          {
            end: 242,
            emphasisEnd: 44,
          },
          {
            end: 345,
            emphasisEnd: 247,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 770,
          },
        ],
      },
    ],
  },
  'left-ventricular-assist-devices#va-ecmo-surveillance': {
    sha256: '4606cae6b7f5b72373aa599d1ad366a871ec5a43f73497ef483af8964624bd83',
    groups: [
      {
        kind: 'list',
        pieces: [
          {
            end: 235,
          },
          {
            end: 361,
          },
          {
            end: 486,
          },
          {
            end: 710,
          },
          {
            end: 940,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 1047,
          },
        ],
      },
    ],
  },
  'pericarditis-and-myopericarditis#pericarditis-red-flags': {
    sha256: '970f2d3aecdfa6b2f79dc7f193eb52a4dd724c3b1afd3af5e1baa18f034e6596',
    groups: [
      {
        kind: 'list',
        pieces: [
          {
            end: 130,
            emphasisEnd: 12,
          },
          {
            end: 231,
            emphasisEnd: 141,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 437,
          },
        ],
      },
    ],
  },
  'bioprosthetic-valve-dysfunction#serial-mitral': {
    sha256: '6bd1e6859f295e4b719e0311dee6fc1fdd4a83249b8d5f3e493c39964a336dd4',
    groups: [
      {
        kind: 'list',
        pieces: [
          {
            end: 125,
            emphasisEnd: 9,
          },
          {
            end: 249,
            emphasisEnd: 132,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 647,
          },
        ],
      },
    ],
  },
  'haemodynamic-definitions-of-ph#definitions': {
    sha256: 'd81d4c795a7ae58034189b99377e8611c795e44e28d00a2d9c3642c5d1c4db66',
    groups: [
      {
        kind: 'list',
        pieces: [
          {
            end: 32,
            emphasisEnd: 3,
          },
          {
            end: 108,
            emphasisEnd: 49,
          },
          {
            end: 194,
            emphasisEnd: 135,
          },
          {
            end: 287,
            emphasisEnd: 230,
          },
          {
            end: 372,
            emphasisEnd: 299,
          },
          {
            end: 460,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 525,
          },
        ],
      },
    ],
  },
  'asymptomatic-severe-as#surveillance': {
    sha256: '6846ff4f1de5bd1c85c4cf7aa692027c65ce52cba8f1fda62539d2889d2f358d',
    groups: [
      {
        kind: 'list',
        pieces: [
          {
            end: 128,
            emphasisEnd: 23,
          },
          {
            end: 189,
            emphasisEnd: 171,
          },
          {
            end: 259,
            emphasisEnd: 242,
          },
        ],
      },
    ],
  },
  'diastolic-stress-echocardiography#acquisition-and-boundary': {
    sha256: 'bbf64850b04ddba89cfc15e90f2c85e471dfe08dcaea059c390b99a4e3946320',
    groups: [
      {
        kind: 'paragraphs',
        pieces: [
          {
            end: 124,
          },
          {
            end: 477,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 848,
          },
        ],
      },
    ],
  },
  'diastolic-parameters#derivation': {
    sha256: '9796aa391c8b573d942c03ac1d268b4243f6e6190bc68f875a810eb99d86b933',
    groups: [
      {
        kind: 'paragraphs',
        pieces: [
          {
            end: 132,
          },
          {
            end: 321,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 675,
          },
        ],
      },
      {
        kind: 'paragraphs',
        pieces: [
          {
            end: 833,
          },
        ],
      },
    ],
  },
  'multiple-and-mixed-valve-disease#mixed-ms-mr': {
    sha256: 'd29420c360c43b93f0d6ae64bf7b3804c3f0f40044db987ded8758073c22852a',
    groups: [
      {
        kind: 'paragraphs',
        pieces: [
          {
            end: 90,
          },
          {
            end: 428,
          },
          {
            end: 762,
          },
        ],
      },
      {
        kind: 'qualification',
        pieces: [
          {
            end: 1002,
          },
        ],
      },
    ],
  },
};
