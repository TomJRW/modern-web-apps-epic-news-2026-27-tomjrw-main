<div align="center">
  <h1 align="center"><a href="https://www.epicweb.dev/epic-stack">📰 Epic News 📰</a></h1>

</div>

## Getting started

1. Duplicate the file `.env.example`, and rename the copy to `.env`
2. Open a new terminal from the Webstorm sidebar.
![Open Webstorm Terminal](/readme/webp/webstorm-terminal.webp)
3. In your new terminal, type the following and hit return:

```sh
npm i
```

This process will take a while, so be patient 😴⏰

4. Once you see the message that everything has been installed, type the
   following into the terminal and hit return:

```sh
npm run setup
```

Again, this will take a while, so be patient 😴⏰

5. Finally, from the terminal again, type:

```sh
npm run dev
```

### Seeing `Filename too long` errors on Windows?

Some test image files have very long paths, and Git on Windows refuses to
handle them unless long paths are turned on. To fix it, choose **Enable Git
long paths** from the run configurations menu at the top of Webstorm and press
the green ▶ Run button. You can also type this into the terminal instead:

```sh
npm run fix:long-paths
```

You only need to do this once on each Windows account.

## Docs - [Code Monster](https://gedsargent.github.io/code-monster/guides/epic-news/root-tsx/)

This project is intended to be a learning resource for developers and students.

To turn the project into a fully featured news site, follow the guide over on
[Code Monster](https://gedsargent.github.io/code-monster/guides/epic-news/root-tsx/).

## Credits - Epic Stack

This starter code is built on top of the rather good Epic Stack, developed by
Kent C. Dodds.

If you want to dive deeper into its inner workings,
[read the docs](https://github.com/epicweb-dev/epic-stack/blob/main/docs)
(please 🙏).
