import { LEGAL, type LegalDocument } from './config'

const { siteName, operator, contactEmail, governingState, effectiveDate, domain } = LEGAL

export const terms: LegalDocument = {
	slug: 'terms',
	title: 'Terms of Use',
	updated: effectiveDate,
	summary: `The short version: be decent, don't cheat or break things, play for fun, and know that trivia answers are checked but not guaranteed. ${siteName} is provided as it is, and some of our questions come from Open Trivia DB under a Creative Commons license.`,
	sections: [
		{
			heading: 'About these terms',
			blocks: [
				`These Terms of Use ("Terms") are an agreement between you and ${operator} ("we", "us"), which runs ${siteName} at ${domain} (the "Service"). By creating an account or using the Service you agree to these Terms and to our [Privacy Policy](/privacy). If you don't agree, please don't use the Service.`
			]
		},
		{
			heading: 'Who can use Trivia Battle',
			blocks: [
				'You must be at least 13 years old to create an account. If you are under 18, you need permission from a parent or guardian, who agrees to these Terms on your behalf.',
				"If you set up or manage a group for an organization, such as a workplace, school or club, you confirm that you're allowed to do so and that the people you invite may take part."
			]
		},
		{
			heading: 'Your account',
			blocks: [
				'Give accurate information when you sign up, keep your password private, and tell us if you think someone else has used your account. You are responsible for activity on your account. One account per person, please.'
			]
		},
		{
			heading: 'Groups, owners and admins',
			blocks: [
				'Games are played in groups. The person who creates a group is its owner and can make other members admins. Owners and admins can invite and approve members, set up and host games, reset leaderboards, start and manage seasons, and remove members. Only the owner can add or remove admins.',
				"Other members of your group can see your display name, the games you play in that group and your scores. If you haven't set a display name, your email address may be shown instead. Owners and admins can also see members' email addresses.",
				"Any member can publish a group's scoreboard as a picture with a public link that anyone can see, including the display names and scores of other players. By joining a group you accept that your display name and scores may appear in one. Only publish or post a scoreboard if your group would be comfortable with it, and remove it if a player in it asks you to. The [Privacy Policy](/privacy) explains how to remove a link."
			]
		},
		{
			heading: 'Fair play and acceptable use',
			blocks: [
				'When you use the Service, you agree not to:',
				{
					list: [
						'use bots, scripts or other automated tools to answer questions or play;',
						'look up answers in a way that ruins the game for others in a competitive group (your group may set its own house rules);',
						'harass, threaten or impersonate anyone, or use offensive names;',
						'try to break, overload, probe or get around the security of the Service, or access accounts or data that are not yours;',
						'copy, scrape or bulk-download the question bank, except as the Open Trivia DB license allows for those questions;',
						'use the Service for anything unlawful.'
					]
				},
				'We may remove content, reset scores or suspend accounts that break these rules.'
			]
		},
		{
			heading: 'Trivia questions',
			blocks: [
				`${siteName}'s questions come from two sources:`,
				{
					list: [
						`Questions written for ${siteName}, some with the help of AI tools and then reviewed. These belong to us.`,
						"Questions from the [Open Trivia Database](https://opentdb.com), a user-contributed collection run by PIXELTAIL GAMES LLC, used under the [Creative Commons Attribution-ShareAlike 4.0 International license](https://creativecommons.org/licenses/by-sa/4.0/) (CC BY-SA 4.0). We have modified some of these questions: fixing formatting and text encoding, correcting or updating answers, and sorting them into our own categories. Our modified versions are also available under CC BY-SA 4.0. Nothing in these Terms limits anyone's rights under that license, and Open Trivia DB does not endorse Trivia Battle."
					]
				},
				`We check answers, but trivia can be wrong, disputed or out of date, and we don't guarantee any question is accurate. If you spot a mistake, tell us at ${contactEmail} and we'll look into it.`
			]
		},
		{
			heading: 'Scores, leaderboards and prizes',
			blocks: [
				'Scores and leaderboards are for fun. We may correct scores affected by bugs, connection problems or cheating, and group owners and admins may start new seasons that reset the leaderboard (past games are kept). Any prizes are offered by the group running them, not by us, and that group is responsible for them and for following any rules that apply to contests in their area.'
			]
		},
		{
			heading: 'Our content',
			blocks: [
				`Apart from licensed material such as Open Trivia DB questions, the Service, including its design, software, text and the ${siteName} name and logo, belongs to ${operator}. We give you a personal, non-transferable permission to use the Service as intended, and you may not copy or resell it.`,
				'If you send us ideas or feedback, we may use them without owing you anything.'
			]
		},
		{
			heading: 'Changes and availability',
			blocks: [
				'We are improving the Service all the time, so features may change, and we may pause or stop parts of it. We aim to keep games running smoothly but can’t promise the Service will always be available, fast or free of errors. A dropped connection may affect your score in a game.'
			]
		},
		{
			heading: 'Ending your use',
			blocks: [
				`You can stop using the Service at any time, and you can ask us to delete your account by emailing ${contactEmail}. We may suspend or close accounts that break these Terms or put the Service or other players at risk.`
			]
		},
		{
			heading: 'Disclaimers',
			blocks: [
				'The Service is provided "as is" and "as available". To the fullest extent the law allows, we disclaim all warranties, express or implied, including warranties of merchantability, fitness for a particular purpose, accuracy and non-infringement.'
			]
		},
		{
			heading: 'Limitation of liability',
			blocks: [
				`To the fullest extent the law allows, ${operator} will not be liable for any indirect, incidental, special, consequential or punitive damages, or for lost data, profits or goodwill, arising from your use of the Service. Our total liability for any claim relating to the Service is limited to the greater of the amount you paid us for the Service in the 12 months before the claim or US$50. Some places don't allow these limits, so they may not all apply to you.`
			]
		},
		{
			heading: 'Indemnity',
			blocks: [
				`If you break these Terms or the law while using the Service, you agree to cover the reasonable costs, including legal fees, that ${operator} incurs as a result of claims by others.`
			]
		},
		{
			heading: 'Governing law',
			blocks: [
				`These Terms are governed by the laws of the State of ${governingState}, USA, without regard to its conflict-of-law rules. Any dispute will be handled in the state or federal courts located in ${governingState}, and you and we agree to those courts' jurisdiction.`
			]
		},
		{
			heading: 'Changes to these terms',
			blocks: [
				'We may update these Terms. When we make a significant change, we will tell you in the app or by email before it takes effect. If you keep using the Service after a change takes effect, you accept the updated Terms.'
			]
		},
		{
			heading: 'Contact',
			blocks: [`Questions about these Terms? Email ${contactEmail}.`]
		}
	]
}
