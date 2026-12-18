<script lang="ts">
	import { resolve } from '$app/paths'
	import LegalLinks from '$lib/components/legal/LegalLinks.svelte'
	import LogoMark from '$lib/components/LogoMark.svelte'
	import { formatQuestionCount } from '$lib/trivia-format'

	let { data } = $props()
</script>

<svelte:head>
	<title>Trivia Battle · Live trivia for groups</title>
	<meta
		name="description"
		content="Run a live quiz night from one screen. Pick a category, share the room, and everyone answers in real time while the scoreboard keeps up."
	/>
</svelte:head>

<div class="landing">
	<header class="wrap siteHeader">
		<a class="wordmark" href={resolve('/')}><LogoMark />Trivia<span>Battle</span></a>
		<nav aria-label="Main" class="siteNav">
			<a href="#how">How it works</a>
			<a href="#categories">Categories</a>
			<a href="#scoring">Scoring</a>
			<a href={resolve('/login')}>Log in</a>
			<a class="buttonPrimary" href={resolve('/register')}>Start a game</a>
		</nav>
	</header>

	<section class="wrap hero">
		<div class="heroCopy">
			<div class="eyebrowRow">
				<div class="bulbs" aria-hidden="true">
					<span></span><span></span><span></span><span></span><span></span>
				</div>
				<span class="eyebrow eyebrowAccent">Live trivia for groups</span>
			</div>
			<h1 class="display heroTitle">
				Lights up.<br />Buzzers ready.<br /><span class="accent">Let's play.</span>
			</h1>
			<p class="lede">
				Trivia Battle runs a live quiz night from one screen. Pick a category, share the room, and
				everyone answers from their own screen while the scoreboard keeps up.
			</p>
			<div class="ctaRow">
				<a class="buttonPrimary bigButton" href={resolve('/register')}>Host a game</a>
				<a class="buttonGhost bigButton" href="#how">See how it works</a>
			</div>
		</div>

		<div class="demoCard" aria-label="Example question">
			<div class="demoTop">
				<span class="eyebrow">Science · Question 4 of 10</span>
				<span class="demoTimer">0:12</span>
			</div>
			<div class="demoBar" aria-hidden="true"><span></span></div>
			<p class="demoQuestion">Which planet in our solar system has the most confirmed moons?</p>
			<ul class="demoChoices">
				<li><span class="chip chipA">A</span>Jupiter</li>
				<li class="picked"><span class="chip chipB">B</span>Saturn</li>
				<li><span class="chip chipC">C</span>Uranus</li>
				<li><span class="chip chipD">D</span>Neptune</li>
			</ul>
			<div class="demoFoot">
				<span>6 of 8 players answered</span><span class="accent">Medium · 7 pts</span>
			</div>
		</div>
	</section>

	<section id="categories" class="band">
		<ul class="wrap categoryList">
			{#each ['History', 'Science', 'Geography', 'Music', 'Movies & TV', 'Sports', 'Entertainment', 'General Knowledge', 'Video Games', 'Star Wars', 'Books & Art', 'Animals', 'Mythology'] as category, i (category)}
				{#if i > 0}<li class="star" aria-hidden="true">✦</li>{/if}
				<li>{category}</li>
			{/each}
		</ul>
	</section>

	<section id="how" class="wrap section">
		<h2 class="display sectionTitle">Three steps to<br />showtime</h2>
		<ol class="steps">
			<li style="--stepColor: var(--marquee)">
				<span class="stepNum">01</span>
				<h3>Set up your group</h3>
				<p>
					Create a group for your office, church, team or friends, and invite members once. Every
					game you run lives there.
				</p>
			</li>
			<li style="--stepColor: var(--flame)">
				<span class="stepNum">02</span>
				<h3>Pick the round</h3>
				<p>
					Choose a category and difficulty, or mix them up. Questions are drawn from a bank of {formatQuestionCount(
						data.bankStats.questions
					)}.
				</p>
			</li>
			<li style="--stepColor: var(--cyan)">
				<span class="stepNum">03</span>
				<h3>Play live</h3>
				<p>
					Players join from their own computer. Questions, the countdown and the answer reveal land
					on every screen at once.
				</p>
			</li>
		</ol>
	</section>

	<section id="scoring" class="scoring">
		<div class="wrap scoringInner">
			<div>
				<h2 class="display sectionTitle">Harder questions.<br />Bigger points.</h2>
				<p class="scoringText">
					Every question carries its difficulty on its sleeve, so the brave get rewarded and nobody
					falls too far behind on the easy ones.
				</p>
			</div>
			<div class="pointTiles">
				<div><span style="color: var(--marquee)">5</span>Easy</div>
				<div><span style="color: var(--flame)">7</span>Medium</div>
				<div><span style="color: var(--cyan)">10</span>Hard</div>
			</div>
		</div>
	</section>

	<section class="wrap section hostSection">
		<h2 class="display sectionTitle">The host runs<br />the show</h2>
		<div class="hostGrid">
			<div>
				<h3>Start when the room is ready</h3>
				<p>See who's connected in the lobby and kick things off with one click.</p>
			</div>
			<div>
				<h3>Watch the answers roll in</h3>
				<p>A live count shows how many players have locked in before time runs out.</p>
			</div>
			<div>
				<h3>Big reveal, every round</h3>
				<p>The right answer and who got it hit every screen at the same moment.</p>
			</div>
			<div>
				<h3>A final scoreboard</h3>
				<p>Crown the winner and keep each group's stats game after game.</p>
			</div>
		</div>
	</section>

	<section class="finale">
		<div class="wrap finaleInner">
			<div class="bulbs" aria-hidden="true">
				<span></span><span></span><span></span><span></span><span></span><span></span><span></span>
			</div>
			<h2 class="display finaleTitle">
				Your next quiz night<br /><span class="accent">starts here</span>
			</h2>
			<a class="buttonPrimary bigButton" href={resolve('/register')}>Host a game</a>
		</div>
	</section>

	<footer class="siteFooter">
		<div class="wrap footerInner">
			<span class="wordmark"><LogoMark />Trivia<span>Battle</span></span>
			<LegalLinks />
			<span class="muted">trivia-battle.com</span>
		</div>
	</footer>
</div>

<style>
	.landing {
		min-height: 100dvh;
	}

	.wrap {
		max-width: 1200px;
		margin: 0 auto;
		padding-inline: 2rem;
	}

	.siteHeader {
		padding-block: 1.75rem;
		display: flex;
		flex-wrap: wrap;
		gap: 1.25rem;
		align-items: center;
		justify-content: space-between;
	}

	.siteHeader .wordmark {
		font-size: 1.875rem;
	}

	.siteNav {
		display: flex;
		flex-wrap: wrap;
		gap: 1.75rem;
		align-items: center;
		font-size: 0.9375rem;
		font-weight: 500;
	}

	.hero {
		padding-block: 3.5rem 6rem;
		display: flex;
		flex-wrap: wrap;
		gap: 3.5rem;
		align-items: center;
	}

	.heroCopy {
		flex: 1 1 520px;
		min-width: 0;
		display: grid;
		gap: 1.75rem;
	}

	.eyebrowRow {
		display: flex;
		align-items: center;
		gap: 0.9rem;
	}

	.heroTitle {
		font-size: clamp(4rem, 8vw, 7rem);
	}

	.lede {
		font-size: 1.25rem;
		line-height: 1.55;
		color: var(--textSoft);
		max-width: 520px;
	}

	.ctaRow {
		display: flex;
		flex-wrap: wrap;
		gap: 0.875rem;
	}

	.bigButton {
		min-height: 56px;
		padding: 1rem 1.9rem;
		font-size: 1.0625rem;
	}

	.demoCard {
		flex: 1 1 440px;
		min-width: 0;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 10px;
		padding: 2rem;
		display: grid;
		gap: 1.35rem;
	}

	.demoTop,
	.demoFoot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
	}

	.demoTimer {
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 2.5rem;
		line-height: 1;
		color: var(--flame);
	}

	.demoBar {
		height: 6px;
		background: var(--line);
		border-radius: 3px;
	}

	.demoBar span {
		display: block;
		width: 60%;
		height: 100%;
		background: var(--flame);
		border-radius: 3px;
	}

	.demoQuestion {
		font-family: var(--fontDisplay);
		font-weight: 800;
		font-size: 2.5rem;
		line-height: 1.05;
	}

	.demoChoices {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}

	.demoChoices li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 1rem;
		background: var(--surfaceHover);
		border-radius: 6px;
		font-weight: 600;
	}

	.demoChoices li.picked {
		outline: 2px solid var(--text);
	}

	.chip {
		width: 32px;
		height: 32px;
		flex: none;
		border-radius: 4px;
		display: grid;
		place-items: center;
		font-weight: 800;
		color: var(--onAccent);
	}

	.chipA {
		background: var(--marquee);
	}
	.chipB {
		background: var(--flame);
	}
	.chipC {
		background: var(--cyan);
	}
	.chipD {
		background: var(--lilac);
	}

	.demoFoot {
		font-size: 0.875rem;
		color: var(--muted);
	}

	.demoFoot .accent {
		font-weight: 700;
	}

	.band {
		background: var(--bgBand);
		border-block: 1px solid var(--line);
	}

	.categoryList {
		list-style: none;
		margin-block: 0;
		padding-block: 1.75rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1.75rem;
		justify-content: center;
		font-family: var(--fontDisplay);
		font-weight: 800;
		font-size: 1.625rem;
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}

	.star {
		color: var(--accentText);
	}

	.section {
		padding-block: 7rem;
	}

	.sectionTitle {
		font-size: clamp(3rem, 5vw, 4rem);
		line-height: 0.95;
		margin-bottom: 3.5rem;
	}

	.steps {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		gap: 2rem;
	}

	.steps li {
		display: grid;
		gap: 0.75rem;
		align-content: start;
	}

	.stepNum {
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 4.5rem;
		line-height: 1;
		color: var(--stepColor);
	}

	.steps p,
	.hostGrid p {
		color: var(--textSoft);
		line-height: 1.6;
		font-size: 1.0625rem;
	}

	.scoring {
		background: var(--marquee);
		color: var(--onAccent);
	}

	.scoringInner {
		padding-block: 6rem;
		display: flex;
		flex-wrap: wrap;
		gap: 3rem;
		align-items: center;
	}

	.scoringInner > * {
		flex: 1 1 420px;
		min-width: 0;
	}

	.scoring .sectionTitle {
		margin-bottom: 1.25rem;
	}

	.scoringText {
		font-size: 1.1875rem;
		line-height: 1.6;
		max-width: 460px;
	}

	.pointTiles {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem;
	}

	.pointTiles div {
		background: #0f0e13;
		color: #f5efe3;
		border-radius: var(--radius);
		padding: 1.5rem;
		text-align: center;
		font-size: 0.875rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}

	.pointTiles span {
		display: block;
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 4.5rem;
		line-height: 1;
		margin-bottom: 0.5rem;
		letter-spacing: 0;
	}

	.hostSection {
		display: flex;
		flex-wrap: wrap;
		gap: 3rem;
	}

	.hostSection .sectionTitle {
		flex: 1 1 360px;
		font-size: 3.5rem;
		margin: 0;
	}

	.hostGrid {
		flex: 2 1 560px;
		min-width: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: 1.75rem 2.5rem;
	}

	.hostGrid h3 {
		margin-bottom: 0.5rem;
		font-size: 1.1875rem;
	}

	.finale {
		border-top: 1px solid var(--line);
	}

	.finaleInner {
		padding-block: 7rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.75rem;
		text-align: center;
	}

	.finaleTitle {
		font-size: clamp(3.5rem, 7vw, 6rem);
		line-height: 0.92;
	}

	.siteFooter {
		border-top: 1px solid var(--line);
	}

	.footerInner {
		padding-block: 2rem;
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		justify-content: space-between;
		align-items: center;
		font-size: 0.875rem;
	}

	.footerInner .wordmark {
		font-size: 1.25rem;
	}

	@media (max-width: 640px) {
		.wrap {
			padding-inline: 1.25rem;
		}

		.siteNav {
			gap: 1rem;
		}

		.demoChoices {
			grid-template-columns: 1fr;
		}

		.section {
			padding-block: 4.5rem;
		}
	}
</style>
