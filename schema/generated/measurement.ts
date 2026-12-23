/**
 * DO NOT EDIT: generated from /schema by `npm run gen:types` (ADR 0003).
 * A unit test fails when this file is out of date.
 */

/**
 * An independently reviewed adult TTE acquisition method, not reference values.
 */
export interface MeasurementMethod {
  /**
   * Stable identifier.
   */
  id: string;
  /**
   * Stable identifier.
   */
  parameter: string;
  /**
   * Exact related reference context (not a navigation parent).
   */
  referenceAssociation: {
    /**
     * Stable identifier.
     */
    topic: string;
    /**
     * Stable identifier.
     */
    block: string;
  };
  /**
   * Pilot adult only.
   */
  age: 'adult';
  /**
   * Echo only.
   */
  modality: 'Echo';
  /**
   * TTE only.
   */
  route: 'TTE';
  /**
   * Acquisition technique.
   */
  technique: '2D' | 'M-mode';
  /**
   * All required views.
   *
   * @minItems 1
   *
   * Items: Acoustic view.
   */
  requiredViews: [
    'plax' | 'la-focused-a4c' | 'la-focused-a2c' | 'rv-focused-a4c',
    ...('plax' | 'la-focused-a4c' | 'la-focused-a2c' | 'rv-focused-a4c')[],
  ];
  /**
   * Non-empty text.
   */
  phase: string;
  /**
   * Non-empty text.
   */
  timing: string;
  /**
   * Ordered method instructions.
   *
   * @minItems 1
   *
   * Items: Non-empty text.
   */
  steps: [string, ...string[]];
  /**
   * Non-empty text.
   */
  qualityCheck: string;
  /**
   * Local figure and text equivalent.
   */
  figure: {
    /**
     * Stable identifier.
     */
    asset: string;
    /**
     * Non-empty text.
     */
    alt: string;
    /**
     * Non-empty text.
     */
    caption: string;
  };
  /**
   * Every clinical field must have evidence.
   *
   * @minItems 1
   *
   * Items: Method evidence.
   */
  evidence: [
    {
      /**
       * Stable identifier.
       */
      source: string;
      /**
       * Non-empty text.
       */
      locator: string;
      /**
       * Evidence fields.
       *
       * @minItems 1
       *
       * Items: Field supported.
       */
      supports: [
        'scope' | 'phase' | 'timing' | 'steps' | 'qualityCheck' | 'figure',
        ...('scope' | 'phase' | 'timing' | 'steps' | 'qualityCheck' | 'figure')[],
      ];
    },
    ...{
      /**
       * Stable identifier.
       */
      source: string;
      /**
       * Non-empty text.
       */
      locator: string;
      /**
       * Evidence fields.
       *
       * @minItems 1
       *
       * Items: Field supported.
       */
      supports: [
        'scope' | 'phase' | 'timing' | 'steps' | 'qualityCheck' | 'figure',
        ...('scope' | 'phase' | 'timing' | 'steps' | 'qualityCheck' | 'figure')[],
      ];
    }[],
  ];
  /**
   * Independent clinical approval.
   */
  review:
    | {
        /**
         * Draft.
         */
        status: 'draft';
      }
    | {
        /**
         * Approved.
         */
        status: 'approved';
        /**
         * Current SME GitHub identity.
         */
        reviewer: 'ovidiu40k';
        /**
         * Approval date.
         */
        date: string;
        /**
         * SHA-256 of exact record and asset.
         */
        digest: string;
      };
}
