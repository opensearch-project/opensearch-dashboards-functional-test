/*
 * Copyright OpenSearch Contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { AD_URL } from '../../../utils/plugins/anomaly-detection-dashboards-plugin/constants';

context('Overview page', () => {
  function validatePageElements() {
    cy.getElementByTestId('overviewTitle').should('exist');
    cy.getElementByTestId('createHttpSampleDetectorButton').should('exist');
    cy.getElementByTestId('createECommerceSampleDetectorButton').should(
      'exist'
    );
    cy.getElementByTestId('createHostHealthSampleDetectorButton').should(
      'exist'
    );
    cy.getElementByTestId('flyoutInfoButton').should('have.length', 3);
  }

  function openAndCloseFlyout(sampleTitle) {
    cy.getElementByTestId('detectorDetailsHeader').should('not.exist');
    cy.getElementByTestId('indexDetailsHeader').should('not.exist');

    cy.contains('.euiCard', sampleTitle)
      .find('[data-test-subj="flyoutInfoButton"]')
      .click();

    cy.get('#flyoutTitle').should('have.text', sampleTitle);
    cy.getElementByTestId('detectorDetailsHeader').should('exist');
    cy.getElementByTestId('indexDetailsHeader').should('exist');

    cy.getElementByTestId('euiFlyoutCloseButton').click();

    cy.getElementByTestId('detectorDetailsHeader').should('not.exist');
    cy.getElementByTestId('indexDetailsHeader').should('not.exist');
  }

  // it('Empty dashboard redirects to overview page', () => {
  //   cy.visit(AD_URL.DASHBOARD);
  //   cy.get('[data-test-subj=emptyDetectorListMessage]').then(($body) => {
  //     if ($body.find("button[data-cy=sampleDetectorButton]").length > 0) {
  //       cy.getElementByTestId('sampleDetectorButton').click();
  //       validatePageElements();
  //     }
  //   })
  // });

  // it('Empty detector list redirects to overview page', () => {
  //   cy.visit(AD_URL.DETECTOR_LIST);
  //   cy.get('[data-test-subj=emptyDetectorListMessage]').then(($body) => {
  //     if ($body.find("button[data-cy=sampleDetectorButton]").length > 0) {
  //       cy.getElementByTestId('sampleDetectorButton').click();
  //       validatePageElements();
  //     }
  //   })
  // });

  beforeEach(() => {
    // Cypress 9 retains the previous page. Enter from the detector list so
    // the Info buttons always belong to the overview opened by this test.
    cy.visit(AD_URL.DETECTOR_LIST);
    cy.getElementByTestId('detectorListHeader').should('be.visible');
    cy.get('.euiSideNav').contains('Anomaly detection').click();
  });

  it('Side nav AD button redirects to overview page', () => {
    validatePageElements();
  });

  context('Flyouts open and close', () => {
    it('HTTP responses sample detector', () => {
      openAndCloseFlyout('Monitor HTTP responses');
    });

    it('eCommerce sample detector', () => {
      openAndCloseFlyout('Monitor eCommerce orders');
    });

    it('Host health sample detector', () => {
      openAndCloseFlyout('Monitor host health');
    });
  });
});
