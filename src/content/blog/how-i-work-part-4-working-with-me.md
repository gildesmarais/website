---
title: "How I work, part 4: working with me"
date: 2026-12-16
showcaseOrder: 4
description: "The fourth part of my 'How I work' series is a short manual for working with me: how I think, where I can be difficult and what I do about it."
language: "en"
tags:
  - reflection
  - systems
  - work
draft: true
---

This is the fourth part of my "How I work" series. In case you missed it, read [part 3 about dotfiles](/blog/how-i-work-part-3-dotfiles-as-infrastructure), [part 2 about the command line](/blog/how-i-work-part-2-the-command-line) and [part 1](/blog/working-productively). The first three parts covered tools. This part covers the person who uses them.

I wrote it as a working agreement.

## Systems

I make sense of things as systems. The extreme case is [my own body](/blog/human-body-as-system). In code, I follow a system from the query to the business it serves. A slow query is a cost, and a flaky deploy is a trust problem. I learned that habit early, in Business Informatics.

At a city portal I introduced the monitoring. It taught me that a system can be technically healthy while the business flies blind. Monitoring tells me whether the infrastructure runs. [fact: product dashboards at the city portal? The profile backs monitoring and analysis only.] tell me whether it does something useful. I connect the two, because dashboards exist to make better decisions possible.

The same habit makes switching languages and domains easy for me. The shape of the system carries over, even when the syntax does not.

## Process

The first bug I notice is usually a missing process. At a lab building custom web apps for renewable energy and sports, I introduced CI and git flows. At the city portal, the monitoring was part of the same pattern.

At a health-tech platform, [fact: the first thing I wanted to improve was the feedback loop; confirm this was the first, or say what it was]. A change should not wait for CI longer than it has to. Slow feedback makes engineers wait, breaks concentration and delays decisions. I profiled the Ruby test suite, added strict linters and tuned GitHub Actions. CI wall-clock time dropped by 33%, and billable minutes by 13%.

I add the smallest process that removes a friction, and [fact: I drop it when it stops paying; confirm or cut]. [Part 3](/blog/how-i-work-part-3-dotfiles-as-infrastructure) shows the same rule at home: I pruned aliases my shell history showed as unused, and I measured the shell startup before I cut it.

## Disagreement

I name the trade-off instead of smoothing it over. I prefer disagreement in writing, with the reasoning, and [fact: once we decide, I commit; confirm or cut].

This has a cost. I often work through a problem and reach a conclusion before everyone else has followed the same reasoning. My instinct is to share the conclusion. That can make a discussion harder than it needs to be, and I can underrate how a decision lands.

So I make the reasoning visible: what I know, what I assume, what I optimise for and what would change my mind. [fact: I ask whether someone wants options or a verdict; confirm or cut.] [fact: I keep the problem apart from the person; confirm or cut.] I keep the opinion as it is and make it easier for others to check.[^1]

## Focus

My social energy is finite. My best work happens in long focus blocks, so I work written and async first. I work 99% remote from Berlin.

[fact: I prefer meetings with an agenda and a decision at the end; confirm or cut.] [fact: any concrete habit, e.g. a written brief before a call, decisions recorded in one place; name what you actually do]. [fact: After a day of back-to-back meetings I need quiet; confirm the wording.] I prefer to recharge so that the next day's work is good.

## Role

I do my best work as a hands-on engineer next to a founder or CTO: I take the hardest problem from design to production myself, as an individual contributor.

I do not measure a career by the number of people who report to me. I stay close to the engineering on purpose, and I want to own a difficult problem from the first design decision to production. At the health-tech platform I took technical ownership of the platform and worked with three engineers, whose performance I coached. I set direction, architecture and standards, and I owned the outcomes. [fact: which people-management duties (hiring, performance reviews, career talks) did you do, and which did you not want?]

Technical ownership covers direction, architecture, standards and outcomes. People management adds hiring, performance, careers and coordination across the organisation. I took on the first fully and the second for a small team; I prefer the work where the engineering stays in my hands.

I prefer to get the business context, the problem instead of the solution, and a direct line to the people who decide.

## Checklist

I work best like this:

- I write things down, and I like it when others do too.
- I prefer the why along with the what.
- I prefer direct feedback, and I take it as information.
- I protect focus time and batch the rest.
- I write down the trade-off before I commit to a big call.

You can expect the same from me: context instead of unexplained instructions, written decisions instead of implicit agreements, honest feedback instead of surprises, and ownership instead of excuses.

## Outlook

That's it for the fourth part. A fifth part could cover how I work with coding agents: the written doctrine, skills and rules I build with. Stay tuned.

[^1]: I learned this one the hard way. [fact: one example of a call that was right but landed badly, or where you learned to soften the delivery; optional]
