---
title: "Rails 5.1 RC1 with Webpack and React"
date: 2017-04-11
description: "Notes from setting up Rails 5.1 RC1 with the webpacker gem and React: the Gemfile change, rails webpacker:install and the hello_react example."
tags:
  - programming
  - ruby
---

My side project turned into a playground for new technologies. Today I set it up
to use `rails-5.1rc1` and [React](https://facebook.github.io/react/).

I’ve been using [yarn](https://yarnpkg.com/) to manage frontend dependencies.
Install yarn on your machine if you haven’t already. Depending on how you’re
deploying your app, your build server might need yarn installed, too.
This article leaves out how to install yarn. Follow the setup instructions on the
project's website and it _should be easy™_.

While I was updating, I kept some notes in this post. They might help—or
totally confuse you. Remember, this post is about Rails 5.1 RC1. Something will
likely change in later releases.

## Installation of ruby dependencies

In your `Gemfile`, change the line with `gem 'rails'` to get bundler to
lock the version to the latest unstable 5.1 release. Also, you want to
install the new [webpacker gem](https://github.com/rails/webpacker).

```ruby
# Gemfile
gem 'rails', '~> 5.1.0.rc1'
gem 'webpacker'
```

Afterwards run `bundle update`. You’re on Rails `5.1.0rcX` now.

The setup of Webpack is still missing. Thankfully there are tasks to set
everything up.

## Installation of Webpack with webpacker

Now it’s time for `rails webpacker:install`.

When that’s done, you’ve set up the Webpack installation. Have a look at the
newly created files (there are quite a few of them).

The additional webpacker tasks are handy. With their help, you can
install your preferred JS framework without much hassle.

## Installing React with webpacker

React has been on top of my “to learn” list for quite a while.

To install it, run `rails webpacker:install:react` and … voilà: React
(with JSX) set up.

OK, but how to use React now?

## Using React

To include a javascript pack, put this in your HTML:

```ruby
= javascript_pack_tag 'application'
```

If you’ve already started `rails s`… hold your horses: you need to start the
webpack development server. That’s new and you need to get used to it
(or change your project’s tmuxinator config).

The webpack server will build/transpile/_apply the magic_ to
your JS code and serve these files. It runs on its own port, defaulting to 8080.
No need to worry about ports now; just start the webpack development server with
`bin/webpack-dev-server`.

Start your rails server (`rails s`) and open your app in your browser.
You shouldn’t be greeted with an _Internal Server Error_ page anymore.

Still, there’s no visible React.

## Trying the `hello_react` example

The `webpacker:install:react` task installs the `hello_react` example. Find it
at `app/javascript/packs/hello_react.jsx`.

To test it, add this to your HTML:

```ruby
= javascript_pack_tag 'hello_react'
```

Save and refresh your browser. You should see a

> Hello React!

at the end of your page now.

## Conclusion

It’s really easy to set up Webpack in a Rails 5.1 project and use React.
I haven’t tested it, but install helpers for Vue.js, Angular, and other
popular frameworks exist. It should be just as easy.

Such an easy setup is possible due to great efforts by the webpacker gem.
Kudos to everyone involved!

On a larger scale, I’m pleased to see Rails jumping on the yarn
and “modern JavaScript” train. If you haven’t already,
[read the Rails 5.1 Release Notes](https://edgeguides.rubyonrails.org/5_1_release_notes.html).
