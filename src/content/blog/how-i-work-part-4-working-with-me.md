---
title: "How I work, part 4: working with me"
date: 2026-12-16
description: "The fourth part of my 'How I work' series is a short manual for working with me: how I think, where I can be difficult and what I do about it."
language: "en"
tags:
  - reflection
  - systems
  - work
draft: true
---

This is the fourth part of my "How I work" series. In case you missed it, read [part 3 about dotfiles](/blog/how-i-work-part-3-dotfiles-as-infrastructure), [part 2 about the command line](/blog/how-i-work-part-2-the-command-line) and [part 1](/blog/working-productively). The first three parts covered tools. This part covers the person who uses them.

I wrote it as a working agreement. Expectations set up front cost less than surprises in month three.

## I see systems first

I make sense of things as systems. The extreme case is [my own body](/blog/human-body-as-system). In code, I follow a system from the query to the business it serves. A slow query is a cost, and a flaky deploy is a trust problem. Business Informatics trained that habit early.

At a city portal I introduced the monitoring. It taught me that a system can be technically healthy while the business flies blind. Monitoring tells me whether the infrastructure runs. [fact: product dashboards at the city portal? The profile backs monitoring and analysis only.] tell me whether it does something useful. I connect the two, because a dashboard is only worth the decisions it makes possible.

The same habit makes switching languages and domains easy for me. The shape of the system carries over, even when the syntax does not.

## I remove friction before I add process

The first bug I notice is usually a missing process. At an energy-software lab I introduced CI and git flows. At the city portal, the monitoring was part of the same pattern.

At a health-tech platform, [fact: the first thing I wanted to improve was the feedback loop; confirm this was the first, or say what it was]. A change should not wait for CI longer than it has to. Slow feedback makes engineers wait, breaks concentration and delays decisions. I profiled the Ruby test suite, added strict linters and tuned GitHub Actions. CI wall-clock time dropped by 33%, and billable minutes by 13%.

I add the smallest process that removes a friction, and I drop it when it stops paying. [Part 3](/blog/how-i-work-part-3-dotfiles-as-infrastructure) shows the same rule at home: I pruned aliases my shell history showed as unused, and I measured the shell startup before I cut it. I do not add process for its own sake. I add it when its absence costs more.

## I optimise for good decisions

I name the trade-off instead of smoothing it over. I prefer disagreement in writing, with the reasoning, and once we decide, I commit.

This has a cost. I often work through a problem and reach a conclusion before everyone else has followed the same reasoning. My instinct is to share the conclusion. That can make a discussion harder than it needs to be, and I can underrate how a decision lands.

So I make the reasoning visible: what I know, what I assume, what I optimise for and what would change my mind. I ask whether someone wants options or a verdict. I keep the problem apart from the person. I do not water down an opinion to make it comfortable. I make it easier to check.[^1]

## I protect the conditions for focus

My social energy is finite. My best work happens in long focus blocks, so I work written and async first. I work 99% remote from Berlin.

Meetings work for me with an agenda and a decision at the end. [fact: any concrete habit, e.g. a written brief before a call, decisions recorded in one place; name what you actually do]. After a day of workshops I need quiet. That is maintenance for the next day of work, and it has nothing to do with interest in the people.

## I choose direct ownership

I do my best work as a hands-on engineer next to a founder or CTO: I take the hardest problem from design to production myself, as an individual contributor.

I do not measure a career by the number of people who report to me. I stay close to the engineering on purpose, and I want to own a difficult problem from the first design decision to production. At the health-tech platform I held the title Engineering Team Lead. I worked as the technical owner of the platform, with three engineers on the team. I set direction, architecture and standards, and I owned the outcomes. [fact: which people-management duties (hiring, performance reviews, career talks) did you do, and which did you not want?]

That is technical leadership. People management is a different job: hiring, performance, careers and coordination across the organisation. I am not rejecting responsibility. I chose where I exercise it.

What I need from you: the business context, the problem instead of the solution, and a direct line.

## Working with me, as a checklist

- Write it down; I will too.
- Give me the why, not only the what.
- Tell me directly. I take it as information.
- Protect focus time and batch the rest.
- Expect a written trade-off before I commit to a big call.

You can expect the same from me: context instead of unexplained instructions, written decisions instead of implicit agreements, honest feedback instead of surprises, and ownership instead of excuses.

## Outlook

That's it for the fourth part. A fifth part could cover how I work with coding agents: the written doctrine, skills and rules I build with. Stay tuned.

[^1]: I learned this one the hard way. [fact: one example of a call that was right but landed badly, or where you learned to soften the delivery; optional]
