/** Phrases by category, each with a clue: `phrase | clue`. Letters, spaces and apostrophes only. */
export interface Phrase {
  text: string;
  clue: string;
  category: string;
}

const LISTS: Record<string, string> = {
  Animals: `
sea turtle | It carries its house while it swims
hungry hippo | A big river animal that wants lunch
giant panda | Black and white and loves bamboo
baby kangaroo | It rides in mom's pocket
sleepy sloth | The slowest napper in the trees
howling wolf | It sings to the moon
electric eel | A swimmer that can shock you
honey badger | Small, brave and fond of sweet stuff
flying squirrel | It glides from tree to tree
polar bear | White fur, cold paws
prickly porcupine | Do not hug this one
bald eagle | It isn't really missing its feathers
hermit crab | It borrows empty shells
snow leopard | A spotted cat from chilly mountains
busy beaver | It builds dams all day
great white shark | A famous fish with many teeth
barn owl | It says hoo from the rafters
fire ant | Tiny, red, and it stings
blue whale | The biggest animal ever
mountain goat | It climbs cliffs like stairs
clown fish | Orange stripes, lives among stingers
wild horse | It gallops with no saddle
tree frog | A sticky-toed hopper up high
fuzzy caterpillar | Someday it will have wings
black widow spider | An eight-legged spinner to stay away from`,
  Food: `
peanut butter and jelly | Two spreads, one famous sandwich
spaghetti and meatballs | Twirl it, then chase the round ones
chocolate chip cookie | Best warm, with milk
grilled cheese | Gooey in the middle, crispy outside
macaroni and cheese | Little elbows in orange sauce
scrambled eggs | Breakfast that got all mixed up
strawberry milkshake | Pink, cold, and needs a straw
buttered popcorn | A movie snack that goes bang
banana split | A sundae with a long yellow fruit
blueberry pancakes | A flat stack with purple dots
chicken noodle soup | Good for a cold day or a cold
french fries | Skinny potatoes
apple pie | A round dessert with a crust
hot dog | It doesn't bark
corn on the cob | Eat it like a typewriter
watermelon slice | Summer fruit with seeds to spit
garlic bread | It keeps vampires away
mashed potatoes | Smooshed and topped with gravy
root beer float | Fizzy, with ice cream on top
taco salad | A crunchy shell full of greens
pumpkin pie | An orange dessert for November
cinnamon roll | A swirl with icing
trail mix | Nuts and raisins for hikers
baked beans | A cookout side dish from a can
toasted marshmallow | Golden, sticky, on a stick`,
  Space: `
shooting star | Make a wish when you see it
full moon | A big round night light
solar system | The sun and everything around it
rings of saturn | Icy hoops around a planet
the red planet | A nickname for Mars
milky way | Our own galaxy
black hole | Not even light gets out
space station | Astronauts live there
rocket ship | Three, two, one, go
moon landing | One giant leap in nineteen sixty nine
asteroid belt | Rocks between Mars and Jupiter
north star | It helped sailors find their way
solar eclipse | Daytime goes dark
outer space | Where there is no air
lunar crater | A dent made by a crash
zero gravity | Everything floats
big dipper | Seven stars shaped like a ladle
space helmet | An astronaut's hat
comet tail | A long glow behind a snowball
planet earth | You are here
giant telescope | It makes far things look near
alien spaceship | A visitor's ride
rover on mars | A robot car very far from home
constellation | A picture made of stars
launch pad | Where the countdown ends`,
  Sports: `
home run | Hit it over the fence
slam dunk | Jump high and stuff it in
touchdown pass | A throw worth six points
soccer goal | The keeper missed it
hat trick | Three scores by one player
free throw | A shot from the line, no one guarding
figure skating | Spins and jumps on ice
swimming pool | Bring your goggles
bowling ball | Heavy, with three holes
hole in one | One swing was enough
ice hockey | Sticks, skates and a puck
stolen base | The runner was sneaky
gold medal | First place at the Olympics
relay race | Pass the baton
skateboard ramp | Roll up, roll down
tennis racket | It has strings but plays no music
jump rope | Skip over it again and again
finish line | Where the race ends
championship game | The last and biggest match
halftime show | Music in the middle
mountain bike | Two wheels for bumpy trails
high dive | A long way down to the water
karate kick | A move for a black belt
team captain | The leader who calls the coin toss
water balloon fight | Everybody gets soaked`,
  Nature: `
thunder and lightning | A boom and a flash
rainbow after the storm | Colors when the sun comes back
erupting volcano | A mountain that blows its top
falling leaves | Autumn's confetti
snowy mountain | Skiers love it
ocean waves | They crash on the beach all day
desert cactus | It keeps water behind its spines
waterfall | A river going over a cliff
tropical island | Sand and palm trees all around
muddy puddle | Splash in it
pine cone | A tree's prickly seed holder
autumn breeze | A cool puff in October
poison ivy | Leaves of three, let it be
coral reef | A busy underwater city
sunny morning | Time to open the curtains
grand canyon | A very big ditch in Arizona
spider web | A sticky silk trap
wild strawberries | Tiny red treats on the trail
morning fog | A cloud sitting on the ground
giant redwood | One of the tallest trees
frozen lake | You could skate on it
bird nest | A home made of twigs
four leaf clover | A lucky find in the grass
hot springs | Nature's bathtub
buried fossil | A very old bone in the rock`,
  'At home': `
remote control | It's always lost in the couch
bunk beds | Who gets the top one?
washing machine | It spins your socks
alarm clock | Beep beep, wake up
toothbrush | Use it twice a day
messy bedroom | Somebody needs to clean up
kitchen sink | Where the dishes wait
rocking chair | It moves but goes nowhere
refrigerator door | Drawings and magnets hang here
stuffed animal | A soft friend for bedtime
bubble bath | Get clean with foam
front porch | A place to sit and wave
light switch | Flip it when it gets dark
board game | Roll the dice and move your piece
pillow fight | A feathery battle
secret hiding place | Nobody will find you here
backyard swing | Pump your legs to go higher
cookie jar | Don't get caught with a hand in it
vacuum cleaner | It's loud and it eats crumbs
garage door | It goes up so the car can come in
bookshelf | Stories stand in rows here
birthday candles | Blow them out and make a wish
dirty laundry | A pile of smelly socks
tool box | Hammers and wrenches live here
night light | It keeps the dark away`,
  Places: `
public library | Shh, people are reading
haunted house | Creaky floors and ghosts
roller coaster | Up slowly, down fast, scream
city zoo | Lions and monkeys live downtown
movie theater | Big screen, sticky floor
pirate ship | Yo ho ho
statue of liberty | A tall green lady with a torch
candy store | A sweet place to spend allowance
fire station | The red trucks park here
school playground | Slides and swings at recess
train station | All aboard
science museum | Dinosaurs and experiments indoors
sandy beach | Bring a bucket and shovel
old castle | It has a moat and a drawbridge
treasure island | X marks the spot
north pole | Very cold, and Santa's address
egyptian pyramid | A pointy tomb in the desert
summer camp | Cabins, canoes and campfires
tree house | A clubhouse up a ladder
ice cream shop | One scoop or two?
county fair | Rides, prizes and prize pigs
baseball stadium | Peanuts and a seventh inning stretch
subway tunnel | Trains run under the street
farmers market | Fresh veggies on Saturday
airport runway | Planes take off here`,
  'Funny sayings': `
raining cats and dogs | A very big storm
piece of cake | Super easy
when pigs fly | Never going to happen
couch potato | Someone who sits all day
butterflies in my stomach | Feeling nervous
let the cat out of the bag | Oops, you told the secret
hold your horses | Wait a minute
cool as a cucumber | Very calm
monkey business | Silly tricks
break a leg | Good luck on stage
cat got your tongue | Why so quiet?
early bird gets the worm | Don't be late
see you later alligator | A rhyming goodbye
bee in your bonnet | You can't stop thinking about it
ants in your pants | You can't sit still
easy as pie | Not hard at all
two peas in a pod | A pair just alike
spill the beans | Tell a secret
hit the hay | Go to bed
under the weather | Feeling sick
wild goose chase | A search that finds nothing
the bee's knees | Really great, long ago
sleep like a log | Snooze very deeply
in hot water | You're in trouble
once in a blue moon | Hardly ever`,
};

export const PHRASES: readonly Phrase[] = Object.entries(LISTS).flatMap(([category, lines]) =>
  lines
    .trim()
    .split('\n')
    .map((line) => {
      const [text = '', clue = ''] = line.split(' | ');
      return { text: text.toUpperCase(), clue, category };
    }),
);

export const CATEGORIES: readonly string[] = Object.keys(LISTS);
