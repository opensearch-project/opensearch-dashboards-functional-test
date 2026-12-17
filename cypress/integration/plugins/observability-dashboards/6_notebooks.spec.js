/*
 * Copyright OpenSearch Contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/// <reference types="cypress" />

import {
  SAMPLE_URL,
  BASE_PATH,
  delayTime,
  MARKDOWN_TEXT,
} from '../../../utils/constants';

import { skipOn } from '@cypress/skip-test';

const testNotebookName = () => {
  let code = (Math.random() + 1).toString(36).substring(7);
  return `Test Notebook ${code}`;
};

const moveToNotebookHome = () => {
  cy.visit(`${BASE_PATH}/app/observability-notebooks#/`);
};

const makeTestNotebook = () => {
  let notebookName = testNotebookName();

  moveToNotebookHome();
  cy.get('a[data-test-subj="createNotebookPrimaryBtn"]').click();
  cy.get('input[data-test-subj="custom-input-modal-input"]').focus();
  cy.get('input[data-test-subj="custom-input-modal-input"]').type(notebookName);
  cy.get('button[data-test-subj="custom-input-modal-confirm-button"]').click();

  cy.contains(`Notebook "${notebookName}" successfully created`);

  cy.get('[data-test-subj="notebookTitle"]')
    .contains(notebookName)
    .should('exist');

  return notebookName;
};

const makeParagraph = () => {
  cy.get('button[data-test-subj="emptyNotebookAddCodeBlockBtn"]').click();
  cy.get('textarea[data-test-subj="editorArea-0"]').should('exist');
};

const makePopulatedParagraph = () => {
  makeParagraph();
  cy.get('textarea[data-test-subj="editorArea-0"]').clear();
  cy.get('textarea[data-test-subj="editorArea-0"]').focus();
  cy.get('textarea[data-test-subj="editorArea-0"]').type(MARKDOWN_TEXT);
  cy.get('button[data-test-subj="runRefreshBtn-0"]').click();
  cy.get('textarea[data-test-subj="editorArea-0"]').should('not.exist');
  cy.get(`a[href="${SAMPLE_URL}"]`).should('exist');
  cy.get('code').contains('POST').should('exist');
};

const deleteNotebook = () => {
  cy.get('button[data-test-subj="notebook-delete-icon"]').click();
  cy.get('input[data-test-subj="delete-notebook-modal-input"]').type('delete');
  cy.get('button[data-test-subj="delete-notebook-modal-delete-button"]').should(
    'not.be.disabled'
  );
  cy.get(
    'button[data-test-subj="delete-notebook-modal-delete-button"]'
  ).click();
};

// Loads the notebooks list and waits for the loading indicator to clear.
const loadNotebooksTable = () => {
  moveToNotebookHome();
  // Let the table finish rendering; clicking select-all too early loses the selection
  cy.wait(delayTime * 3);
  cy.get('[data-test-subj="globalLoadingIndicator"]').should('not.exist');
};

const SELECT_ALL_SELECTOR = 'input[data-test-subj="checkboxSelectAll"]';
const DELETE_SELECTED_SELECTOR =
  'button[data-test-subj="deleteSelectedNotebooks"]';

// One cleanup pass. Does nothing if the list is empty (the select-all checkbox
// only exists when there are notebooks). After deleting, reloads the list and
// retries if notebooks remain, e.g. when a delete request failed with a 500.
const deleteNotebooksAttempt = (attemptsLeft) => {
  loadNotebooksTable();
  cy.get('body').then(($body) => {
    if ($body.find(SELECT_ALL_SELECTOR).length === 0) {
      cy.log('No notebooks to delete');
      return;
    }

    cy.get(SELECT_ALL_SELECTOR).click();
    cy.get(DELETE_SELECTED_SELECTOR, { timeout: delayTime * 20 })
      .contains(/Delete \d+ notebooks?/)
      .should('exist');
    cy.get(DELETE_SELECTED_SELECTOR).click();
    cy.get('input[data-test-subj="delete-notebook-modal-input"]').type(
      'delete'
    );
    cy.get(
      'button[data-test-subj="delete-notebook-modal-delete-button"]'
    ).should('not.be.disabled');
    cy.get(
      'button[data-test-subj="delete-notebook-modal-delete-button"]'
    ).click();

    cy.wait('@deleteNotebook', { timeout: delayTime * 20 });
    // Give the remaining delete requests time to finish before re-checking
    cy.wait(delayTime * 3);

    loadNotebooksTable();
    cy.get('body').then(($after) => {
      if ($after.find(SELECT_ALL_SELECTOR).length === 0) {
        return;
      }
      if (attemptsLeft > 1) {
        cy.log('Notebooks remain after delete, retrying');
        deleteNotebooksAttempt(attemptsLeft - 1);
      } else {
        cy.get(SELECT_ALL_SELECTOR).should('not.exist');
      }
    });
  });
};

const deleteAllNotebooks = () => {
  cy.intercept(
    'DELETE',
    `${BASE_PATH}/api/observability/notebooks/note/savedNotebook/*`
  ).as('deleteNotebook');

  cy.wait(delayTime * 3);
  deleteNotebooksAttempt(3);
};

describe('Testing notebook actions', () => {
  beforeEach(() => {
    let notebookName = makeTestNotebook();
    cy.wrap({ name: notebookName }).as('notebook');
  });

  afterEach(() => {
    deleteNotebook();
  });

  it('Creates a code paragraph', () => {
    makeParagraph();

    cy.get('button[data-test-subj="runRefreshBtn-0"]').contains('Run').click();
    cy.get('div[data-test-subj="paragraphInputErrorText"]')
      .contains('Input is required.')
      .should('exist');
  });

  it('Renders markdown', () => {
    makePopulatedParagraph();
    cy.get('td').contains('b2').should('exist');
  });
});

describe('Test reporting integration if plugin installed', () => {
  beforeEach(() => {
    let notebookName = makeTestNotebook();
    cy.wrap({ name: notebookName }).as('notebook');
    cy.get('body').then(($body) => {
      skipOn($body.find('#reportingActionsButton').length <= 0);
    });
    makePopulatedParagraph();
    cy.get('.euiContextMenuPanel').should('not.exist');
    cy.get('button[data-test-subj="reporting-actions-button"]').should(
      'be.visible'
    );
    cy.get('button[data-test-subj="reporting-actions-button"]').click();
  });

  after(() => {
    deleteAllNotebooks();
  });

  it('Create in-context PDF report from notebook', () => {
    cy.get('button.euiContextMenuItem:nth-child(1)')
      .contains('Download PDF')
      .click({ force: true });
    cy.get('body')
      .contains('Please continue report generation in the new tab')
      .should('exist');
  });

  it('Create in-context PNG report from notebook', () => {
    cy.get('button.euiContextMenuItem:nth-child(2)')
      .contains('Download PNG')
      .click({ force: true });
    cy.get('body')
      .contains('Please continue report generation in the new tab')
      .should('exist');
  });

  it('Create on-demand report definition from context menu', () => {
    cy.get('button.euiContextMenuItem:nth-child(3)')
      .contains('Create report definition')
      .click({ force: true });
    cy.location('pathname', { timeout: delayTime * 3 }).should(
      'include',
      '/reports-dashboards'
    );
    cy.get('#reportSettingsName').type('Create notebook on-demand report');
    cy.get('#createNewReportDefinition').click({ force: true });
  });

  it('View reports homepage from context menu', () => {
    cy.get('button.euiContextMenuItem:nth-child(4)')
      .contains('View reports')
      .click({ force: true });
    cy.location('pathname', { timeout: delayTime * 3 }).should(
      'include',
      '/reports-dashboards'
    );
  });
});
