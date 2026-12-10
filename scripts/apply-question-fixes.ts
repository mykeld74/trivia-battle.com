import { neon } from '@neondatabase/serverless'

const sql = neon(process.env.DATABASE_URL!)

type Fix =
	| { action: 'delete'; questionText: string }
	| {
			action: 'update'
			questionText: string
			correctAnswer: string
			incorrectAnswers: string[]
	  }

const fixes: Fix[] = [
	{ action: 'delete', questionText: "'True'" },
	{
		action: 'update',
		questionText:
			'What is the name of the popular Netflix series about a boy who can talk to dead people?',
		correctAnswer: 'Stranger Things',
		incorrectAnswers: ['BoJack Horseman', 'The Umbrella Academy', 'Boogie Pop']
	},
	{
		action: 'update',
		questionText: "Who played 'Dobby' in the Harry Potter film series?",
		correctAnswer: 'Toby Jones',
		incorrectAnswers: ['Warwick Davis', 'Rupert Grint', 'Daniel Radcliffe']
	},
	{
		action: 'update',
		questionText:
			"'The Big Lebowski', directed by the Coen brothers, features a character known as 'the Dude'. What is his full name?",
		correctAnswer: 'Jeffrey Lebowski',
		incorrectAnswers: ['Jeff Bridges', 'John Goodman', 'Sam Elliott']
	},
	{
		action: 'update',
		questionText:
			"'The Grand Budapest Hotel' includes a character named Zero Moustafa, who is portrayed as the manager of which hotel?",
		correctAnswer: 'The Grand Budapest Hotel',
		incorrectAnswers: ['The Zubrowka', 'Hotel California', 'Grand Hotel']
	},
	{
		action: 'update',
		questionText:
			'\'True or False: The song "Shallow" from the film \'A Star is Born\' (2018) was written by Lady Gaga and Mark Ronson.',
		correctAnswer: 'True',
		incorrectAnswers: ['False']
	},
	{
		action: 'update',
		questionText:
			"'True or False: The 2016 film 'Moana' was the first Disney animated feature to have a Polynesian protagonist.'",
		correctAnswer: 'True',
		incorrectAnswers: ['False']
	},
	{
		action: 'update',
		questionText:
			"'True or False: The film 'Inception' was nominated for the Academy Award for Best Picture.",
		correctAnswer: 'True',
		incorrectAnswers: ['False']
	},
	{
		action: 'update',
		questionText:
			"'Breaking Bad' stars Bryan Cranston as Walter White. What is the name of the character he played in 'Malcolm in the Middle'?",
		correctAnswer: 'Hal',
		incorrectAnswers: ['Francis', 'Debbie', 'Frank']
	},
	{
		action: 'update',
		questionText: "What is the name of the main character in 'The Mandalorian'?",
		correctAnswer: 'Din Djarin',
		incorrectAnswers: ['Mando', 'Baby Yoda', 'Bo-Katan']
	},
	{
		action: 'update',
		questionText:
			"Which actress starred in the film 'The Girl with the Dragon Tattoo' (2011)?",
		correctAnswer: 'Rooney Mara',
		incorrectAnswers: ['Noomi Rapace', 'Jennifer Lawrence', 'Carey Mulligan']
	},
	{
		action: 'delete',
		questionText:
			"Which actress starred in both 'The Silence of the Lambs' and 'Lost in Translation'?"
	},
	{
		action: 'delete',
		questionText:
			"'The Mandalorian' features a creature known as the 'Mandalorian's Beast'. What is this creature commonly referred to as?"
	},
	{
		action: 'update',
		questionText:
			"'The Mandalorian' features a bounty hunter known simply as 'Mando'. What is the name of his species?",
		correctAnswer: 'Human',
		incorrectAnswers: ['Mandalorian', 'Togruta', 'Zabrak']
	},
	{
		action: 'update',
		questionText: 'Which country borders Spain to the south?',
		correctAnswer: 'Morocco',
		incorrectAnswers: ['Portugal', 'France', 'Italy']
	},
	{
		action: 'delete',
		questionText: 'Which country does not border France?'
	},
	{
		action: 'update',
		questionText: "Which mountain is known as 'Roof of the World'?",
		correctAnswer: 'Pamir Mountains',
		incorrectAnswers: ['Mount Everest', 'K2', 'Makalu']
	},
	{
		action: 'delete',
		questionText: "What is the world's deepest salt lake, located in central Asia?"
	},
	{
		action: 'delete',
		questionText: "What is the world's deepest saltwater lake?"
	},
	{
		action: 'delete',
		questionText: 'Which of these lakes is considered the deepest in Europe?'
	}
]

async function main() {
	let deleted = 0
	let updated = 0

	for (const fix of fixes) {
		if (fix.action === 'delete') {
			const result = await sql`
				DELETE FROM questions_cache
				WHERE external_id LIKE 'gen-%'
				  AND question_text = ${fix.questionText}
				RETURNING id
			`
			if (result.length > 0) {
				deleted += result.length
				console.log(`Deleted: ${fix.questionText.slice(0, 60)}`)
			} else {
				console.warn(`Not found for delete: ${fix.questionText.slice(0, 60)}`)
			}
			continue
		}

		const result = await sql`
			UPDATE questions_cache
			SET correct_answer = ${fix.correctAnswer},
			    incorrect_answers = ${JSON.stringify(fix.incorrectAnswers)}
			WHERE external_id LIKE 'gen-%'
			  AND question_text = ${fix.questionText}
			RETURNING id
		`
		if (result.length > 0) {
			updated += result.length
			console.log(`Updated: ${fix.questionText.slice(0, 60)}`)
		} else {
			console.warn(`Not found for update: ${fix.questionText.slice(0, 60)}`)
		}
	}

	console.log(`\nDone. Updated ${updated}, deleted ${deleted}.`)
}

main().catch(console.error)
