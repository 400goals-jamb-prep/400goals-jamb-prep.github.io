// Full model topic: Number bases. In notes, a line that starts with "# " is a heading.
{
const t=SUBJECTS.find(s=>s.id==='mth').topics.find(t=>t.id==='bases');
t.name='Number bases';
t.notes=['# What a base means',
'The base tells you how many different digits are used. Base two uses 0 and 1. Base five uses 0, 1, 2, 3 and 4. Base ten uses 0 to 9.',
'A digit can never be equal to the base or bigger than it. So 25₅ is not a valid number, because base five has no digit 5.',
'The small number written below shows the base: 101₂ means 101 in base two.',
'# Changing any base to base ten',
'From right to left, the place values are 1, the base, the base squared, the base cubed, and so on.',
'Multiply each digit by its place value, then add.',
'For digits after the point, the place values are 1/base, 1/base², 1/base³. In base two these are 0.5, 0.25 and 0.125.',
'# Changing base ten to another base',
'Whole number: divide by the new base again and again until you reach 0. Read the remainders from bottom to top.',
'Fraction part: multiply by the new base again and again. Read the whole-number parts from top to bottom.',
'# Changing between two bases that are not ten',
'Go through base ten: change the first number to base ten, then change that to the new base.',
'Shortcut for bases two and eight: each digit in base eight equals three digits in base two.',
'# Adding, subtracting, multiplying and dividing',
'Addition: when a column reaches the base or more, divide by the base. Write the remainder and carry the quotient.',
'Subtraction: when you borrow 1, you borrow the value of the base, not ten.',
'Multiplication and division: work as usual but carry in the given base. You can also change to base ten, calculate, and change back.',
'# Finding an unknown base or digit',
'Change both sides to base ten, then solve the equation. The base must be bigger than every digit in the number.',
'# Modular arithmetic',
'a mod n means the remainder when a is divided by n. For example, 17 mod 5 = 2.',
'# Common mistakes',
'Reading the remainders from top to bottom instead of bottom to top.',
'Borrowing ten when the question is in another base.',
'Leaving the answer in base ten when the question asks for another base.'];
t.example='';
t.examples=[
['Change 342₅ to base ten.','The place values are 25, 5 and 1.','(3 × 25) + (4 × 5) + (2 × 1) = 75 + 20 + 2','Answer: 97'],
['Change 29 in base ten to base two.','29 ÷ 2 = 14 remainder 1; 14 ÷ 2 = 7 remainder 0; 7 ÷ 2 = 3 remainder 1','3 ÷ 2 = 1 remainder 1; 1 ÷ 2 = 0 remainder 1','Read from bottom to top. Answer: 11101₂'],
['Change 10.11₂ to base ten.','Whole part: (1 × 2) + (0 × 1) = 2','Fraction part: (1 × 0.5) + (1 × 0.25) = 0.75','Answer: 2.75'],
['Change 0.375 in base ten to base two.','0.375 × 2 = 0.75, so write 0','0.75 × 2 = 1.5, so write 1 and continue with 0.5','0.5 × 2 = 1.0, so write 1 and stop','Read from top to bottom. Answer: 0.011₂'],
['Add 256₇ and 164₇.','Units: 6 + 4 = 10 = 1 seven and 3. Write 3, carry 1.','Sevens: 5 + 6 + 1 = 12 = 1 seven and 5. Write 5, carry 1.','Next column: 2 + 1 + 1 = 4','Answer: 453₇'],
['Subtract 134₅ from 312₅.','Units: 2 − 4 is not possible, so borrow 5: 7 − 4 = 3.','Fives: 1 has become 0. Borrow 5: 5 − 3 = 2.','Next column: 3 has become 2, and 2 − 1 = 1.','Answer: 123₅'],
['Change 53₈ to base two using the shortcut.','5 in base eight is 101 in base two.','3 in base eight is 011 in base two.','Answer: 101011₂'],
['If 45 in base x equals 29 in base ten, find x.','Change to base ten: 4x + 5 = 29','4x = 24','x = 6. Check: 6 is bigger than the digits 4 and 5.']];
t.qs.push(
['Add 1011₂ and 110₂.',['11101₂','10001₂','10011₂','1111₂'],1,['Units: 1 + 0 = 1. Twos: 1 + 1 = 2, so write 0 and carry 1.','Fours: 0 + 1 + 1 = 2, so write 0 and carry 1. Eights: 1 + 1 = 2, so write 0 and carry 1.','The answer is 10001₂. Check in base ten: 11 + 6 = 17.']],
['Subtract 1011₂ from 11010₂.',['1111₂','1101₂','10001₂','1011₂'],0,['Change to base ten: 11010₂ = 26 and 1011₂ = 11.','26 − 11 = 15','15 in base two is 1111₂.']],
['Multiply 110₂ by 101₂.',['11010₂','10110₂','11100₂','11110₂'],3,['Change to base ten: 110₂ = 6 and 101₂ = 5.','6 × 5 = 30','30 = 16 + 8 + 4 + 2, so the answer is 11110₂.']],
['Evaluate 341₅ − 142₅.',['143₅','204₅','144₅','199₅'],2,['Units: 1 − 2 is not possible, so borrow 5: 6 − 2 = 4.','Fives: 4 has become 3. Borrow 5: 8 − 4 = 4.','Next column: 3 has become 2, and 2 − 1 = 1. The answer is 144₅.']],
['Convert 0.101₂ to base ten.',['0.625','0.5','0.375','0.101'],0,['The place values after the point are 0.5, 0.25 and 0.125.','(1 × 0.5) + (0 × 0.25) + (1 × 0.125)','0.5 + 0.125 = 0.625']],
['Convert 12.5 in base ten to base two.',['1010.1₂','1100.01₂','1100.1₂','1110.1₂'],2,['Whole part: 12 = 8 + 4, which is 1100₂.','Fraction part: 0.5 × 2 = 1.0, so write 1 after the point.','The answer is 1100.1₂.']],
['Convert 0.75 in base ten to base four.',['0.2₄','0.3₄','0.11₄','0.75₄'],1,['Multiply the fraction by the new base: 0.75 × 4 = 3.0.','The whole-number part is 3 and nothing is left.','The answer is 0.3₄.']],
['Convert 125₈ to base two.',['1010101₂','1010110₂','1100101₂','1011101₂'],0,['Change each digit to three binary digits: 1 = 001, 2 = 010, 5 = 101.','Join them: 001010101','Remove the zeros in front: 1010101₂.']],
['Convert 110111₂ to base eight.',['55₈','76₈','73₈','67₈'],3,['Group the digits in threes from the right: 110 and 111.','110₂ = 6 and 111₂ = 7','The answer is 67₈.']],
['Convert 231₅ to base three.',['2101₃','2110₃','2011₃','1220₃'],1,['Change to base ten: (2 × 25) + (3 × 5) + 1 = 66.','Divide by 3: 66, 22, 7, 2, 0. The remainders are 0, 1, 1, 2.','Read from bottom to top: 2110₃.']],
['If 23 in base x plus 14 in base x equals 41 in base x, find x.',['5','7','6','8'],2,['Change to base ten: (2x + 3) + (x + 4) = 4x + 1','3x + 7 = 4x + 1','x = 6']],
['If 2y1₄ equals 45 in base ten, find the digit y.',['3','2','1','0'],0,['Change to base ten: (2 × 16) + (y × 4) + 1 = 45','33 + 4y = 45, so 4y = 12','y = 3']],
['Divide 1100₂ by 11₂.',['11₂','101₂','110₂','100₂'],3,['Change to base ten: 1100₂ = 12 and 11₂ = 3.','12 ÷ 3 = 4','4 in base two is 100₂.']],
['Evaluate (9 + 8) mod 6.',['3','5','2','1'],1,['9 + 8 = 17','17 ÷ 6 = 2 remainder 5','The answer is 5.']],
['If x + 4 ≡ 1 (mod 7) and x is from 0 to 6, find x.',['3','5','4','6'],2,['Subtract 4 from both sides: x ≡ −3 (mod 7).','Add 7 to make it positive: −3 + 7 = 4.','x = 4. Check: 4 + 4 = 8, and 8 mod 7 = 1.']]);
}
