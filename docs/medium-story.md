# The .env File That Lived in Dave's Laptop

*How we stopped passing secrets around in chat and started pulling them from Azure Key Vault with one command*

Every team has a Dave.

Dave isn't a person, exactly. Dave is a role. Dave is whoever has the working `.env` file. When a new developer joins, the onboarding guide says something like this:

> 1. Clone the repo.
> 2. Run `npm install`.
> 3. Ask Dave for the `.env`.

Step three is where onboarding goes to die.

On my last team, our Dave was on a two-week hiking holiday with no mobile signal, and he was very proud of that. The new joiner, Sofia, spent her first morning learning the codebase and her first afternoon collecting secrets. One came from a pinned message in a chat channel from 2023. Another came from a colleague who "thought it was still the right one". A third, the database password, came in a direct message along with the note "delete this after".

Nobody deleted it after. Nobody ever does.

By Wednesday, Sofia's app was talking to the staging database with an outdated Redis key. It took another half a day to work out why the cache "just didn't work on her machine".

The silly part is that all of those secrets were already stored properly in **Azure Key Vault**. The production services read them from there every day. Locally, though, we were still running on copy, paste and hope.

So I wrote a small tool to close that gap: `@amittksharma/azure-keyvault-env`.

---

## The idea in one sentence

It reads the list of secrets your service needs, fetches each one from Azure Key Vault using your own Azure login, and writes them into your local `.env` file.

```sh
npx @amittksharma/azure-keyvault-env --vault my-vault
# Done! ✨ 30 secrets written to /path/to/project/.env
```

That's the whole pitch. Now for why it's built the way it is.

---

## Where does the "list of secrets" come from?

If your service runs on Kubernetes with Helm, you most likely already have a `values.yaml` that maps environment variable names to Key Vault secret names. Something like this:

```yaml
serviceConfig:
  DATABASE_URL: my-service-database-url
  REDIS_KEY: shared-redis-key
  PAYMENT_API_KEY: payments-api-key
```

The cluster already uses this file to inject secrets in production. The tool reads **the same file**. You don't need a second list to keep in sync, and nothing drifts between "what prod uses" and "what my laptop uses". When someone adds a new secret to the chart, the next local pull picks it up automatically.

Other keys in the file, such as your Helm `app:` block, are ignored. Comments, YAML anchors and Helm-style merge keys (`<<: *shared`) all work, so you don't have to simplify a file you already rely on.

Not using Helm? No problem. Any `.yaml` file with a mapping works, and `--object` tells the tool which top-level key to read.

---

## Use case 1: The new joiner's first morning

Let's give Sofia another go.

She clones the repo, logs in to Azure as she would anyway (`az login`), and runs:

```sh
npx @amittksharma/azure-keyvault-env
```

With no flags, it starts a short setup in the terminal. It asks which vault to use, where the YAML file is, where to write `.env`, and which YAML object holds the mapping. At the end it offers to save the answers to `azureVault.yaml`.

A few seconds later she has a working `.env`. Dave can stay up his mountain.

The tool uses *her* Azure login. If she has read access to the vault (the **Key Vault Secrets User** role, or a `get` access policy), it works. If she doesn't, it fails and tells her so. Access control stays in Azure, where your security team already manages it, and not with whoever happens to have the file.

---

## Use case 2: Every day after that

Once `azureVault.yaml` is committed, nobody has to answer those questions again. Paths in that file are resolved relative to the file itself, so it works on every machine and from any folder.

Most teams wrap the command in a script:

```json
{
  "scripts": {
    "pull-secrets": "azure-keyvault-env --path=serviceConfig/values.yaml"
  }
}
```

```sh
npm install --save-dev @amittksharma/azure-keyvault-env
npm run pull-secrets
```

Somebody rotated the database password? Run `pull-secrets`. A new feature needs a new API key? It's in `values.yaml` now, so run `pull-secrets`. You no longer need to ask in the team channel "has anyone got the new one?".

Short on keystrokes? The package also installs a shorter command, `akv-env`.

---

## Use case 3: Test, stage and prod without editing anything

Most services have one vault per environment. Instead of changing the vault name by hand (and forgetting to change it back), you list the environments once:

```yaml
# azureVault.yaml
azVault: my-test-vault
objectName: serviceConfig
completeSourceFilePath: serviceConfig/values.yaml
completeTargetFilePath: .env
environments:
  test: my-test-vault
  stage: my-stage-vault
  prod: my-prod-vault
```

Then you choose one when you run it:

```sh
npx @amittksharma/azure-keyvault-env               # test, the default
npx @amittksharma/azure-keyvault-env --env stage
npx @amittksharma/azure-keyvault-env --env prod --target .env.prod
```

Writing prod secrets to a separate `.env.prod` is a nice habit. It means a quick debugging session against production doesn't quietly overwrite your everyday local setup.

If someone types `--env staging` instead of `--env stage`, the tool doesn't guess. It fails and lists the environment names you actually configured.

---

## Use case 4: In the pipeline

Integration tests often need real secrets too. Because the tool never waits for input when there's no terminal, it's safe to use in CI. It either does the job or fails with a clear message, and it doesn't hang until the build times out.

**GitHub Actions**, with Azure's federated login (no stored passwords):

```yaml
permissions:
  id-token: write
  contents: read
steps:
  - uses: actions/checkout@v4
  - uses: azure/login@v2
    with:
      client-id: ${{ secrets.AZURE_CLIENT_ID }}
      tenant-id: ${{ secrets.AZURE_TENANT_ID }}
      subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
  - run: npx @amittksharma/azure-keyvault-env --env test
```

**Azure Pipelines:**

```yaml
- task: AzureCLI@2
  inputs:
    azureSubscription: my-service-connection
    scriptType: bash
    scriptLocation: inlineScript
    inlineScript: npx @amittksharma/azure-keyvault-env --env test
```

The exit codes keep things simple: `0` means every secret was fetched and written, and `1` means something went wrong. If even one secret is missing, the build fails. That's exactly what you want to discover in CI and not in front of a customer.

---

## Use case 5: Retiring the homegrown script

Be honest: your team probably already has one. A bash or Node script someone wrote in a hurry two years ago, looping over `values.yaml` and calling `az keyvault secret show`. It mostly works. Nobody wants to touch it.

The common flags map straight across (`--path`, `--outDir`, `--env`), so switching usually means changing one line in `package.json`. Existing `.env` files keep working. Keys the tool manages are updated in place, and everything else in the file, including your own variables and comments, is kept.

---

## The boring parts that matter most

A tool that handles secrets should be dull and predictable. These are the places where I went out of my way to make it so.

**It checks your file before it touches Azure.** Duplicate keys, invalid names, a number where a secret name should be: every problem is reported in one run, with line numbers, and nothing is fetched or written until the file is clean.

```text
Duplicate keys in values.yaml:
- serviceConfig.KEY_42 (lines 45, 204, 206)
```

**It can't be tricked into running commands.** Vault and secret names are checked against Azure's naming rules, and `az` is called without a shell. A "secret name" like `x; rm -rf ~` is rejected with an error that names the exact characters that aren't allowed.

**It merges instead of appending.** Run it once or fifty times and you get the same `.env`. It doesn't pile up duplicate lines, and it leaves your own lines alone.

**It quotes values properly.** Passwords with `#`, `=`, spaces or quotes, and even multi-line PEM keys, load exactly as they were stored when read by dotenv-compatible loaders. If a value can't be written safely, the run stops instead of corrupting your file.

**It keeps the file private.** `.env` is written with owner-only permissions (`0600`), and an existing file is tightened to match.

**It never logs secret values.** Logs mention secret *names* only, so a screen share or a CI log won't leak anything.

---

## Before you start

You'll need:

- **Node.js** 22.22+, 24.15+, or 26+
- The **Azure CLI**, logged in (`az login`)
- **Read access** to the secrets in your vault

And please add `.env` to your `.gitignore`. The tool keeps your secrets out of chat messages. Keeping them out of Git is up to you.

---

## What happened to Dave?

Dave came back from his hike, sunburnt and very happy. Nobody had messaged him once. His onboarding duties had been replaced by one line in the README:

> 3. Run `npm run pull-secrets`.

He said he felt a little less needed. We told him that was the nicest thing a piece of tooling can do for a person.

If your team still has a Dave, try it:

```sh
npx @amittksharma/azure-keyvault-env --help
```

- **npm:** [@amittksharma/azure-keyvault-env](https://www.npmjs.com/package/@amittksharma/azure-keyvault-env)
- **GitHub:** [amittkSharma/azure-vault-secrets](https://github.com/amittkSharma/azure-vault-secrets)

Questions, bugs or a flag you're missing? Open an issue. And if it saves your next new joiner a morning, I'd love to hear about it.
