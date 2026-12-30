const EventEmitter = require('events');
const myEmitter = new EventEmitter();

myEmitter.on('greet', (name) => {
    console.log(`Hello, ${name}!`);
});
myEmitter.emit('greet', 'Vastika');

myEmitter.on('exit', () => {
    console.log('Exiting the application...');
});

myEmitter.emit('greet','2nd year');
myEmitter.emit('exit');