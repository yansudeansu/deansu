import { Component } from '@angular/core'

@Component({
  selector: 'status-card',
  templateUrl: '../templates/card.html',
  styleUrls: ['../styles/card.css', '../styles/shared.css'],
})
export class StatusCard {
  available = true
  classes = ''
}

@Component({
  selector: 'status-summary',
  templateUrl: '../templates/card.html',
  styleUrl: '../styles/card.css',
})
export class StatusSummary {
  available = false
  classes = ''
}
