# Contributing to BizPilot

Start with an issue containing a simulated store ID, the exact prompt, the expected result and the observed output. Use fictional data. Keep credentials, real visit notes, databases from customer devices and local settings out of commits and screenshots.

Edit the routing and sales-guide sources under `docs/app/merchant_data/`. Regenerate browser copies with `node scripts/build.mjs`. Keep the optional model path separate from local calculations. For changes to the fixture, check the overview counts, eligibility and redaction together.

Run the following checks from the repository root. They use bundled data and simulated model responses.

```bash
node scripts/build.mjs --check
node --test tests/*.cjs tests/*.mjs
python3 -B -m unittest discover -s tests
```

For UI changes, run `python3 bizpilot.py serve`. Check the homepage, store switcher, visit card and API settings on both wide and narrow screens. Submit a focused pull request with a short explanation and the test results.
