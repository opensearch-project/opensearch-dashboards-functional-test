/*
 * Copyright OpenSearch Contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/// <reference types="cypress" />

import {
  SERVICE_NAME,
  setTimeFilter,
  delayTime,
} from '../../../utils/constants';

describe('Testing services table', () => {
  beforeEach(() => {
    cy.visit('app/observability-traces#/services', {
      onBeforeLoad: (win) => {
        win.sessionStorage.clear();
      },
    });
    setTimeFilter();
  });

  it('Searches correctly', () => {
    cy.get('input[type="search"]')
      .first()
      .focus()
      .type(`${SERVICE_NAME}{enter}`);
    cy.get('[data-test-subj="superDatePickerApplyTimeButton"]').click();
    cy.contains(' (1)').should('exist');
  });

  it('Opens service flyout', () => {
    cy.contains('6.42').should('exist');
    // Each services refetch regenerates row ids and remounts the rows, so wait
    // for the table to finish loading before querying the button to click
    cy.get('.euiBasicTable-loading, .ouiBasicTable-loading').should(
      'not.exist'
    );
    // Cypress 9 does not re-query a detached subject on click(). Rows can
    // remount more than once after loading, so first wait until the first
    // button's id is stable across a short pause, then click it only while it
    // is attached; should() retries the whole query if the row remounts.
    const buttonSelector =
      'button[data-test-subj^="service-flyout-action-btn"]:first';
    cy.get(buttonSelector, { timeout: 60000 })
      .invoke('attr', 'data-test-subj')
      .then((id) => {
        cy.wait(delayTime);
        cy.get(buttonSelector).should('have.attr', 'data-test-subj', id);
      });
    cy.get(buttonSelector)
      .should(($el) => {
        expect(Cypress.dom.isAttached($el)).to.be.true;
      })
      .click();
    cy.wait(delayTime);
    cy.get('span').contains('Overview').should('exist');
  });
});

describe('Testing service view empty state', () => {
  beforeEach(() => {
    // exception is thrown on loading EuiDataGrid in cypress only, ignore for now
    cy.on('uncaught:exception', (err) => {
      if (err.message.includes('ResizeObserver loop')) return false;
    });
    cy.visit(`app/observability-traces#/services/${SERVICE_NAME}`, {
      onBeforeLoad: (win) => {
        win.sessionStorage.clear();
      },
    });
  });
});

describe('Testing service view', () => {
  beforeEach(() => {
    // exception is thrown on loading EuiDataGrid in cypress only, ignore for now
    cy.on('uncaught:exception', (err) => {
      if (err.message.includes('ResizeObserver loop')) return false;
    });
    cy.visit(`app/observability-traces#/services/${SERVICE_NAME}`, {
      onBeforeLoad: (win) => {
        win.sessionStorage.clear();
      },
    });
    setTimeFilter(undefined, false);
  });
});
