# invoice-kit

A small command-line invoicing tool. Invoices are kept in `data/invoices.json`.

    node bin/invoice.js create <customer> <name:qty:price>... [--tax <region>] [--discount <fraction>]
    node bin/invoice.js list
    node bin/invoice.js show <number>
    node bin/invoice.js paid <number>

Run the tests with `npm test`.
